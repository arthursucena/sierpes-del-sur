import {deleteApp, initializeApp} from "firebase-admin/app";
import {
  Firestore,
  Timestamp,
  getFirestore,
} from "firebase-admin/firestore";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  requestTableReservationService,
} from "../../src/weeklyTables/requestTableReservationService";

const projectId = "sierpes-del-sur-request-reservation-test";
const app = initializeApp(
  {projectId},
  "request-table-reservation-tests",
);

let db: Firestore;

/**
 * Removes all emulator documents between integration tests.
 *
 * @return {Promise<void>} Completion promise.
 */
async function clearTestData(): Promise<void> {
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
 * Seeds a linked member account and an open weekly table.
 *
 * @return {Promise<void>} Completion promise.
 */
async function seedReservationScenario(): Promise<void> {
  await db.collection("accounts").doc("uid-reservation-test").set({
    email: "reservation@sierpes.local",
    memberId: "member-reservation-test",
    role: "member",
  });

  await db.collection("weeklyTables").doc("table-reservation-test").set({
    title: "Mesa de prueba",
    system: "Dungeons & Dragons",
    gameMasterName: "GM de prueba",
    weekday: 5,
    startsAt: "21:00",
    timeZone: "America/Argentina/Cordoba",
    capacity: 5,
    beginnerFriendly: true,
    status: "open",
  });
}

const identity = {
  uid: "uid-reservation-test",
  email: "reservation@sierpes.local",
  emailVerified: true,
};

describe("requestTableReservationService integration", () => {
  beforeAll(() => {
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
      throw new Error(
        "Integration tests must run against the Firestore emulator",
      );
    }

    db = getFirestore(app);
  });

  beforeEach(async () => {
    await clearTestData();
    await seedReservationScenario();
  });

  afterAll(async () => {
    await clearTestData();
    await deleteApp(app);
  });

  it("creates a pending reservation from the trusted account member ID",
    async () => {
      const result = await requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      });

      expect(result).toEqual({
        reservationId:
          "table-reservation-test__member-reservation-test",
        status: "pending",
        created: true,
      });

      const snapshot = await db
        .collection("tableReservations")
        .doc(result.reservationId)
        .get();

      expect(snapshot.exists).toBe(true);

      const reservation = snapshot.data();

      expect(reservation?.weeklyTableId).toBe(
        "table-reservation-test",
      );
      expect(reservation?.requester).toEqual({
        type: "member",
        memberId: "member-reservation-test",
      });
      expect(reservation?.status).toBe("pending");
      expect(reservation?.revision).toBe(1);
      expect(reservation?.createdAt).toBeInstanceOf(Timestamp);
      expect(reservation?.updatedAt).toBeInstanceOf(Timestamp);

      const activitySnapshot = await db
        .collection("memberActivityEvents")
        .where("memberId", "==", "member-reservation-test")
        .get();

      expect(activitySnapshot.size).toBe(1);

      const activity = activitySnapshot.docs[0]?.data();

      expect(activity).toMatchObject({
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-reservation-test",
        weeklyTableId: "table-reservation-test",
        reservationId: result.reservationId,
        aggregateRevision: 1,
        actorUid: "uid-reservation-test",
      });
      expect(activity?.occurredAt).toBeInstanceOf(Timestamp);
    });

  it("is idempotent for repeated requests from the same member",
    async () => {
      const first = await requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      });

      const second = await requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      });

      expect(first.created).toBe(true);
      expect(second).toEqual({
        reservationId: first.reservationId,
        status: "pending",
        created: false,
      });

      const snapshot = await db
        .collection("tableReservations")
        .where(
          "weeklyTableId",
          "==",
          "table-reservation-test",
        )
        .get();

      expect(snapshot.size).toBe(1);
      expect(snapshot.docs[0]?.get("revision")).toBe(1);

      const activitySnapshot = await db
        .collection("memberActivityEvents")
        .where("memberId", "==", "member-reservation-test")
        .get();

      expect(activitySnapshot.size).toBe(1);
      expect(activitySnapshot.docs[0]?.get("action")).toBe("requested");
    });

  it("reopens a cancelled reservation instead of duplicating it",
    async () => {
      const first = await requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      });

      await db
        .collection("tableReservations")
        .doc(first.reservationId)
        .update({
          status: "cancelled",
        });

      const reopened = await requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      });

      expect(reopened).toEqual({
        reservationId: first.reservationId,
        status: "pending",
        created: true,
      });

      const snapshot = await db
        .collection("tableReservations")
        .doc(first.reservationId)
        .get();

      expect(snapshot.data()?.status).toBe("pending");
      expect(snapshot.data()?.revision).toBe(2);

      const activitySnapshot = await db
        .collection("memberActivityEvents")
        .where("memberId", "==", "member-reservation-test")
        .get();

      expect(activitySnapshot.size).toBe(2);

      expect(
        activitySnapshot.docs.map((document) => document.get("action")),
      ).toEqual(["requested", "requested"]);

      expect(
        activitySnapshot.docs
          .map((document) => document.get("aggregateRevision"))
          .sort((left, right) => left - right),
      ).toEqual([1, 2]);
    });

  it("starts a legacy cancelled reservation at revision 1",
    async () => {
      const reservationId =
        "table-reservation-test__member-reservation-test";

      await db
        .collection("tableReservations")
        .doc(reservationId)
        .set({
          weeklyTableId: "table-reservation-test",
          requester: {
            type: "member",
            memberId: "member-reservation-test",
          },
          status: "cancelled",
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });

      const reopened = await requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      });

      expect(reopened).toEqual({
        reservationId,
        status: "pending",
        created: true,
      });

      const reservationSnapshot = await db
        .collection("tableReservations")
        .doc(reservationId)
        .get();

      expect(reservationSnapshot.get("revision")).toBe(1);

      const activitySnapshot = await db
        .collection("memberActivityEvents")
        .where("memberId", "==", "member-reservation-test")
        .get();

      expect(activitySnapshot.size).toBe(1);
      expect(
        activitySnapshot.docs[0]?.get("aggregateRevision"),
      ).toBe(1);
    });

  it("rejects an invalid existing aggregate revision without writes",
    async () => {
      const reservationId =
        "table-reservation-test__member-reservation-test";

      await db
        .collection("tableReservations")
        .doc(reservationId)
        .set({
          weeklyTableId: "table-reservation-test",
          requester: {
            type: "member",
            memberId: "member-reservation-test",
          },
          status: "cancelled",
          revision: 0,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });

      await expect(
        requestTableReservationService(db, {
          weeklyTableId: "table-reservation-test",
          identity,
        }),
      ).rejects.toThrow("INVALID_AGGREGATE_REVISION");

      const reservationSnapshot = await db
        .collection("tableReservations")
        .doc(reservationId)
        .get();

      expect(reservationSnapshot.get("status")).toBe("cancelled");
      expect(reservationSnapshot.get("revision")).toBe(0);

      const activitySnapshot = await db
        .collection("memberActivityEvents")
        .where("memberId", "==", "member-reservation-test")
        .get();

      expect(activitySnapshot.empty).toBe(true);
    });

  it("rejects requests for a paused weekly table", async () => {
    await db
      .collection("weeklyTables")
      .doc("table-reservation-test")
      .update({
        status: "paused",
      });

    await expect(
      requestTableReservationService(db, {
        weeklyTableId: "table-reservation-test",
        identity,
      }),
    ).rejects.toThrow("WEEKLY_TABLE_NOT_OPEN");
  });
});
