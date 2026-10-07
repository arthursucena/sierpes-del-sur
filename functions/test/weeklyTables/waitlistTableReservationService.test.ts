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
  waitlistTableReservationService,
} from "../../src/weeklyTables/waitlistTableReservationService";

const projectId = "sierpes-del-sur-waitlist-reservation-test";
const app = initializeApp(
  {projectId},
  "waitlist-table-reservation-tests",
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
 * Creates a table reservation fixture.
 *
 * @param {string} reservationId Reservation id.
 * @param {"pending" | "confirmed" | "waitlisted" | "cancelled"} status Status.
 * @return {Promise<void>} Completion promise.
 */
async function createReservation(
  reservationId: string,
  status: "pending" | "confirmed" | "waitlisted" | "cancelled",
): Promise<void> {
  await firestore.collection("tableReservations").doc(reservationId).set({
    weeklyTableId: "table-1",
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

describe("waitlistTableReservationService integration", () => {
  it("moves a pending reservation to the waiting list", async () => {
    await createAccount("admin-uid", "admin");
    await createReservation("reservation-1", "pending");

    await firestore.collection("weeklyTables").doc("table-1").set({
      title: " La última puerta ",
      system: " Dungeons & Dragons ",
      gameMasterName: " DM de prueba ",
      weekday: 5,
      startsAt: "21:00",
      timeZone: " America/Argentina/Cordoba ",
      locationName: " Sierpes del Sur ",
    });

    const result = await waitlistTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result).toEqual({
      reservationId: "reservation-1",
      status: "waitlisted",
      changed: true,
    });

    const reservation = await firestore
      .collection("tableReservations")
      .doc("reservation-1")
      .get();

    expect(reservation.get("status")).toBe("waitlisted");
    expect(reservation.get("revision")).toBe(1);
    expect(reservation.get("waitlistedAt")).toBeDefined();

    const activitySnapshot = await firestore
      .collection("memberActivityEvents")
      .where("reservationId", "==", "reservation-1")
      .get();

    expect(activitySnapshot.size).toBe(1);

    const activity = activitySnapshot.docs[0];

    expect(activity?.data()).toMatchObject({
      kind: "weekly-table-reservation",
      action: "waitlisted",
      memberId: "reservation-1-member",
      weeklyTableId: "table-1",
      reservationId: "reservation-1",
      aggregateRevision: 1,
      actorUid: "admin-uid",
      subjectSnapshot: {
        title: "La última puerta",
        system: "Dungeons & Dragons",
        gameMasterName: "DM de prueba",
        weekday: 5,
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: "Sierpes del Sur",
      },
    });
    expect(activity?.get("occurredAt")).toBeDefined();
  });

  it("increments an existing reservation revision atomically",
    async () => {
      await createAccount("admin-uid", "admin");
      await createReservation("reservation-1", "pending");

      await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .update({
          revision: 7,
        });

      await firestore.collection("weeklyTables").doc("table-1").set({
        title: "Mesa de prueba",
        system: "Dungeons & Dragons",
        gameMasterName: "GM de prueba",
        weekday: 5,
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
      });

      const result = await waitlistTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "admin-uid",
      });

      expect(result.changed).toBe(true);

      const reservation = await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .get();

      expect(reservation.get("revision")).toBe(8);

      const activitySnapshot = await firestore
        .collection("memberActivityEvents")
        .where("reservationId", "==", "reservation-1")
        .get();

      expect(activitySnapshot.size).toBe(1);
      expect(
        activitySnapshot.docs[0]?.get("aggregateRevision"),
      ).toBe(8);
    });

  it("rejects an invalid aggregate revision without writes",
    async () => {
      await createAccount("admin-uid", "admin");
      await createReservation("reservation-1", "pending");

      await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .update({
          revision: 0,
        });

      await firestore.collection("weeklyTables").doc("table-1").set({
        title: "Mesa de prueba",
        system: "Dungeons & Dragons",
        gameMasterName: "GM de prueba",
        weekday: 5,
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
      });

      await expect(
        waitlistTableReservationService(firestore, {
          reservationId: "reservation-1",
          adminUid: "admin-uid",
        }),
      ).rejects.toThrow("INVALID_AGGREGATE_REVISION");

      const reservation = await firestore
        .collection("tableReservations")
        .doc("reservation-1")
        .get();

      expect(reservation.get("status")).toBe("pending");
      expect(reservation.get("revision")).toBe(0);

      const activitySnapshot = await firestore
        .collection("memberActivityEvents")
        .where("reservationId", "==", "reservation-1")
        .get();

      expect(activitySnapshot.empty).toBe(true);
    });

  it("is idempotent for an already waitlisted reservation", async () => {
    await createAccount("admin-uid", "admin");
    await createReservation("reservation-1", "waitlisted");

    const result = await waitlistTableReservationService(firestore, {
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result).toEqual({
      reservationId: "reservation-1",
      status: "waitlisted",
      changed: false,
    });

    const activitySnapshot = await firestore
      .collection("memberActivityEvents")
      .where("reservationId", "==", "reservation-1")
      .get();

    expect(activitySnapshot.empty).toBe(true);

    const reservation = await firestore
      .collection("tableReservations")
      .doc("reservation-1")
      .get();

    expect(reservation.get("revision")).toBeUndefined();
  });

  it("rejects waiting-list changes from a non-admin account", async () => {
    await createAccount("member-uid", "member");
    await createReservation("reservation-1", "pending");

    await expect(
      waitlistTableReservationService(firestore, {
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

  it("does not waitlist a confirmed reservation", async () => {
    await createAccount("admin-uid", "admin");
    await createReservation("reservation-1", "confirmed");

    await expect(
      waitlistTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "admin-uid",
      }),
    ).rejects.toThrow("RESERVATION_NOT_WAITLISTABLE");
  });

  it("does not waitlist a cancelled reservation", async () => {
    await createAccount("admin-uid", "admin");
    await createReservation("reservation-1", "cancelled");

    await expect(
      waitlistTableReservationService(firestore, {
        reservationId: "reservation-1",
        adminUid: "admin-uid",
      }),
    ).rejects.toThrow("RESERVATION_NOT_WAITLISTABLE");
  });
});
