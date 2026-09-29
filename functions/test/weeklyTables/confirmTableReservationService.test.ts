import {deleteApp, initializeApp} from "firebase-admin/app";
import {Firestore, getFirestore} from "firebase-admin/firestore";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  confirmTableReservationService,
} from "../../src/weeklyTables/confirmTableReservationService";

const projectId = "sierpes-del-sur-confirm-reservation-test";
const app = initializeApp(
  {projectId},
  "confirm-table-reservation-tests",
);
let firestore: Firestore;

/**
 * Removes all emulator documents between integration tests.
 *
 * @return {Promise<void>} Completion promise.
 */
async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;

  if (!host) {
    throw new Error("FIRESTORE_EMULATOR_HOST is required");
  }

  const response = await fetch(
    `http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    {method: "DELETE"},
  );

  if (!response.ok) {
    throw new Error(`Failed to clear Firestore emulator: ${response.status}`);
  }
}

/**
 * Creates an application account fixture.
 *
 * @param {string} uid Firebase uid.
 * @param {"admin" | "member"} role Application role.
 * @return {Promise<void>} Completion promise.
 */
async function createAccount(
  uid: string,
  role: "admin" | "member",
): Promise<void> {
  await firestore.collection("accounts").doc(uid).set({
    email: `${uid}@example.com`,
    memberId: `${uid}-member`,
    role,
  });
}

/**
 * Creates a weekly table fixture.
 *
 * @param {string} tableId Weekly table id.
 * @param {number} capacity Maximum confirmed seats.
 * @param {number | undefined} confirmedCount Confirmed seat aggregate.
 * @return {Promise<void>} Completion promise.
 */
async function createWeeklyTable(
  tableId: string,
  capacity: number,
  confirmedCount?: number,
): Promise<void> {
  const data: Record<string, unknown> = {
    title: "Mesa de prueba",
    system: "Test System",
    gameMasterName: "Test GM",
    weekday: 1,
    startsAt: "20:00",
    timeZone: "America/Argentina/Cordoba",
    capacity,
    beginnerFriendly: true,
    status: "open",
  };

  if (confirmedCount !== undefined) {
    data.confirmedCount = confirmedCount;
  }

  await firestore.collection("weeklyTables").doc(tableId).set(data);
}

/**
 * Creates a reservation fixture.
 *
 * @param {string} reservationId Reservation id.
 * @param {string} tableId Weekly table id.
 * @param {"pending" | "confirmed" | "waitlisted" | "cancelled"} status Status.
 * @return {Promise<void>} Completion promise.
 */
async function createReservation(
  reservationId: string,
  tableId: string,
  status: "pending" | "confirmed" | "waitlisted" | "cancelled",
): Promise<void> {
  await firestore.collection("tableReservations").doc(reservationId).set({
    weeklyTableId: tableId,
    requester: {
      type: "member",
      memberId: `${reservationId}-member`,
    },
    status,
  });
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error(
      "Integration tests must run against the Firestore emulator",
    );
  }

  firestore = getFirestore(app);
});

beforeEach(async () => {
  await clearFirestore();
});

afterAll(async () => {
  await deleteApp(app);
});

describe("confirmTableReservationService integration", () => {
  it("confirms a pending reservation and consumes one seat", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable("table-1", 5, 2);
    await createReservation("reservation-1", "table-1", "pending");

    const result = await confirmTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result).toEqual({
      reservationId: "reservation-1",
      status: "confirmed",
      changed: true,
    });

    const [reservation, table] = await Promise.all([
      firestore.collection("tableReservations").doc("reservation-1").get(),
      firestore.collection("weeklyTables").doc("table-1").get(),
    ]);

    expect(reservation.get("status")).toBe("confirmed");
    expect(table.get("confirmedCount")).toBe(3);
  });

  it("treats a missing confirmedCount as zero during migration", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable("table-1", 3);
    await createReservation("reservation-1", "table-1", "pending");

    await confirmTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("confirmedCount")).toBe(1);
  });

  it("rejects confirmation from a non-admin account", async () => {
    await createAccount("member-uid", "member");
    await createWeeklyTable("table-1", 5, 0);
    await createReservation("reservation-1", "table-1", "pending");

    await expect(
      confirmTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "member-uid",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");

    const reservation = await firestore
      .collection("tableReservations")
      .doc("reservation-1")
      .get();

    expect(reservation.get("status")).toBe("pending");
  });

  it("is idempotent for an already confirmed reservation", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable("table-1", 5, 1);
    await createReservation("reservation-1", "table-1", "confirmed");

    const result = await confirmTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result.changed).toBe(false);

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("confirmedCount")).toBe(1);
  });

  it("never exceeds capacity under concurrent confirmations", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable("table-1", 1, 0);
    await createReservation("reservation-a", "table-1", "pending");
    await createReservation("reservation-b", "table-1", "pending");

    const results = await Promise.allSettled([
      confirmTableReservationService(firestore, {
        reservationId: "reservation-a",
        adminUid: "admin-uid",
      }),
      confirmTableReservationService(firestore, {
        reservationId: "reservation-b",
        adminUid: "admin-uid",
      }),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);

    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);

    const [table, reservationA, reservationB] = await Promise.all([
      firestore.collection("weeklyTables").doc("table-1").get(),
      firestore.collection("tableReservations").doc("reservation-a").get(),
      firestore.collection("tableReservations").doc("reservation-b").get(),
    ]);

    expect(table.get("confirmedCount")).toBe(1);

    const statuses = [
      reservationA.get("status"),
      reservationB.get("status"),
    ];

    expect(
      statuses.filter((status) => status === "confirmed"),
    ).toHaveLength(1);

    expect(
      statuses.filter((status) => status === "pending"),
    ).toHaveLength(1);
  });
});
