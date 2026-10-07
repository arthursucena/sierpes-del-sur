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
  cancelTableReservationService,
} from "../../src/weeklyTables/cancelTableReservationService";

const projectId = "sierpes-del-sur-cancel-reservation-test";
const app = initializeApp(
  {projectId},
  "cancel-table-reservation-tests",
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
    `http://${host}/emulator/v1/projects/${projectId}` +
      "/databases/(default)/documents",
    {method: "DELETE"},
  );

  if (!response.ok) {
    throw new Error(
      `Failed to clear Firestore emulator: ${response.status}`,
    );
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
 * @param {number | undefined} confirmedCount Confirmed seat aggregate.
 * @return {Promise<void>} Completion promise.
 */
async function createWeeklyTable(
  tableId: string,
  confirmedCount?: number,
): Promise<void> {
  const data: Record<string, unknown> = {
    title: "Mesa de prueba",
    system: "Test System",
    gameMasterName: "Test GM",
    weekday: 1,
    startsAt: "20:00",
    timeZone: "America/Argentina/Cordoba",
    capacity: 5,
    beginnerFriendly: true,
    status: "open",
  };

  if (confirmedCount !== undefined) {
    data.confirmedCount = confirmedCount;
  }

  await firestore.collection("weeklyTables").doc(tableId).set(data);
}

/**
 * Creates a table reservation fixture.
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

describe("cancelTableReservationService integration", () => {
  it("cancels a confirmed reservation and releases one seat", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable("table-1", 3);
    await createReservation(
      "reservation-1",
      "table-1",
      "confirmed",
    );

    const result = await cancelTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result).toEqual({
      reservationId: "reservation-1",
      status: "cancelled",
      changed: true,
    });

    const [reservation, table] = await Promise.all([
      firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .get(),
      firestore.collection("weeklyTables").doc("table-1").get(),
    ]);

    expect(reservation.get("status")).toBe("cancelled");
    expect(reservation.get("revision")).toBe(1);
    expect(reservation.get("cancelledAt")).toBeDefined();
    expect(table.get("confirmedCount")).toBe(2);

    const activitySnapshot = await firestore
      .collection("memberActivityEvents")
      .where("reservationId", "==", "reservation-1")
      .get();

    expect(activitySnapshot.size).toBe(1);

    const activity = activitySnapshot.docs[0];

    expect(activity?.data()).toMatchObject({
      kind: "weekly-table-reservation",
      action: "cancelled",
      memberId: "reservation-1-member",
      weeklyTableId: "table-1",
      reservationId: "reservation-1",
      aggregateRevision: 1,
      actorUid: "admin-uid",
    });
    expect(activity?.get("occurredAt")).toBeDefined();
  });

  it("increments an existing reservation revision atomically",
    async () => {
      await createAccount("admin-uid", "admin");
      await createWeeklyTable("table-1", 3);
      await createReservation(
        "reservation-1",
        "table-1",
        "confirmed",
      );

      await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .update({
          revision: 7,
        });

      await cancelTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "admin-uid",
      });

      const [reservation, table, activitySnapshot] = await Promise.all([
        firestore
          .collection("tableReservations")
          .doc("reservation-1")
          .get(),
        firestore
          .collection("weeklyTables")
          .doc("table-1")
          .get(),
        firestore
          .collection("memberActivityEvents")
          .where("reservationId", "==", "reservation-1")
          .get(),
      ]);

      expect(reservation.get("status")).toBe("cancelled");
      expect(reservation.get("revision")).toBe(8);
      expect(table.get("confirmedCount")).toBe(2);
      expect(activitySnapshot.size).toBe(1);
      expect(
        activitySnapshot.docs[0]?.get("aggregateRevision"),
      ).toBe(8);
    });

  it("rejects an invalid aggregate revision without releasing a seat",
    async () => {
      await createAccount("admin-uid", "admin");
      await createWeeklyTable("table-1", 3);
      await createReservation(
        "reservation-1",
        "table-1",
        "confirmed",
      );

      await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .update({
          revision: 0,
        });

      await expect(
        cancelTableReservationService(firestore, {
          reservationId: "reservation-1",
          adminUid: "admin-uid",
        }),
      ).rejects.toThrow("INVALID_AGGREGATE_REVISION");

      const [reservation, table, activitySnapshot] = await Promise.all([
        firestore
          .collection("tableReservations")
          .doc("reservation-1")
          .get(),
        firestore
          .collection("weeklyTables")
          .doc("table-1")
          .get(),
        firestore
          .collection("memberActivityEvents")
          .where("reservationId", "==", "reservation-1")
          .get(),
      ]);

      expect(reservation.get("status")).toBe("confirmed");
      expect(reservation.get("revision")).toBe(0);
      expect(table.get("confirmedCount")).toBe(3);
      expect(activitySnapshot.empty).toBe(true);
    });

  it.each(["pending", "waitlisted"] as const)(
    "cancels a %s reservation without changing occupancy",
    async (status) => {
      await createAccount("admin-uid", "admin");
      await createWeeklyTable("table-1", 2);
      await createReservation(
        "reservation-1",
        "table-1",
        status,
      );

      await cancelTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "admin-uid",
      });

      const [reservation, table] = await Promise.all([
        firestore
          .collection("tableReservations")
          .doc("reservation-1")
          .get(),
        firestore.collection("weeklyTables").doc("table-1").get(),
      ]);

      expect(reservation.get("status")).toBe("cancelled");
      expect(reservation.get("revision")).toBe(1);
      expect(table.get("confirmedCount")).toBe(2);

      const activitySnapshot = await firestore
        .collection("memberActivityEvents")
        .where("reservationId", "==", "reservation-1")
        .get();

      expect(activitySnapshot.size).toBe(1);
      expect(activitySnapshot.docs[0]?.get("action")).toBe("cancelled");
      expect(activitySnapshot.docs[0]?.get("aggregateRevision")).toBe(1);
      expect(activitySnapshot.docs[0]?.get("memberId"))
        .toBe("reservation-1-member");
    },
  );

  it("is idempotent for an already cancelled reservation", async () => {
    await createAccount("admin-uid", "admin");
    await createWeeklyTable("table-1", 2);
    await createReservation(
      "reservation-1",
      "table-1",
      "cancelled",
    );

    const result = await cancelTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result).toEqual({
      reservationId: "reservation-1",
      status: "cancelled",
      changed: false,
    });

    const table = await firestore
      .collection("weeklyTables")
      .doc("table-1")
      .get();

    expect(table.get("confirmedCount")).toBe(2);

    const reservation = await firestore
      .collection("tableReservations")
      .doc("reservation-1")
      .get();

    expect(reservation.get("revision")).toBeUndefined();

    const activitySnapshot = await firestore
      .collection("memberActivityEvents")
      .where("reservationId", "==", "reservation-1")
      .get();

    expect(activitySnapshot.empty).toBe(true);
  });

  it("rejects cancellation from a non-admin account", async () => {
    await createAccount("member-uid", "member");
    await createWeeklyTable("table-1", 1);
    await createReservation(
      "reservation-1",
      "table-1",
      "confirmed",
    );

    await expect(
      cancelTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "member-uid",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");

    const [reservation, table] = await Promise.all([
      firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .get(),
      firestore.collection("weeklyTables").doc("table-1").get(),
    ]);

    expect(reservation.get("status")).toBe("confirmed");
    expect(table.get("confirmedCount")).toBe(1);

    const activitySnapshot = await firestore
      .collection("memberActivityEvents")
      .where("reservationId", "==", "reservation-1")
      .get();

    expect(activitySnapshot.empty).toBe(true);
  });

  it(
    "rejects a confirmed reservation when occupancy is inconsistent",
    async () => {
      await createAccount("admin-uid", "admin");
      await createWeeklyTable("table-1", 0);
      await createReservation(
        "reservation-1",
        "table-1",
        "confirmed",
      );

      await expect(
        cancelTableReservationService(firestore, {
          reservationId: "reservation-1",
          adminUid: "admin-uid",
        }),
      ).rejects.toThrow(
        "INVALID_WEEKLY_TABLE_CONFIRMED_COUNT",
      );

      const reservation = await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .get();

      expect(reservation.get("status")).toBe("confirmed");

      const activitySnapshot = await firestore
        .collection("memberActivityEvents")
        .where("reservationId", "==", "reservation-1")
        .get();

      expect(activitySnapshot.empty).toBe(true);
    },
  );
});
