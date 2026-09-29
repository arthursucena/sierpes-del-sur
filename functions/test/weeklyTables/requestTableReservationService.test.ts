import {
  Firestore,
  Timestamp,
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

const PROJECT_ID = "sierpes-del-sur";
const EMULATOR_HOST = "127.0.0.1";
const EMULATOR_PORT = 8080;

let db: Firestore;

/**
 * Deletes documents created by this integration test.
 *
 * @return {Promise<void>} Completion promise.
 */
async function clearTestData(): Promise<void> {
  const collections = [
    "tableReservations",
    "weeklyTables",
    "accounts",
  ];

  for (const collectionName of collections) {
    const snapshot = await db.collection(collectionName).get();

    await Promise.all(
      snapshot.docs.map((document) => document.ref.delete()),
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
    process.env.FIRESTORE_EMULATOR_HOST =
      `${EMULATOR_HOST}:${EMULATOR_PORT}`;

    db = new Firestore({
      projectId: PROJECT_ID,
    });
  });

  beforeEach(async () => {
    await clearTestData();
    await seedReservationScenario();
  });

  afterAll(async () => {
    await clearTestData();
    await db.terminate();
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
      expect(reservation?.createdAt).toBeInstanceOf(Timestamp);
      expect(reservation?.updatedAt).toBeInstanceOf(Timestamp);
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
