import {deleteApp, initializeApp} from "firebase-admin/app";
import {Firestore, getFirestore} from "firebase-admin/firestore";
import {afterAll, beforeAll, beforeEach, describe, expect, it} from "vitest";

import {
  getMyTableReservationsService,
} from "../../src/weeklyTables/getMyTableReservationsService";

const projectId = "sierpes-del-sur-my-reservations-test";
const app = initializeApp({projectId}, "get-my-table-reservations-tests");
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
 * @param {string | undefined} memberId Optional linked member id.
 * @return {Promise<void>} Completion promise.
 */
async function createAccount(uid: string, memberId?: string): Promise<void> {
  const data: Record<string, unknown> = {
    email: `${uid}@example.com`,
    role: "member",
  };

  if (memberId !== undefined) {
    data.memberId = memberId;
  }

  await firestore.collection("accounts").doc(uid).set(data);
}

/**
 * Creates a reservation fixture.
 *
 * @param {string} reservationId Reservation document id.
 * @param {string} memberId Requester member id.
 * @param {unknown} status Stored reservation status.
 * @param {unknown} weeklyTableId Stored weekly table id.
 * @param {string} requesterType Stored requester type.
 * @return {Promise<void>} Completion promise.
 */
async function createReservation(
  reservationId: string,
  memberId: string,
  status: unknown,
  weeklyTableId: unknown = "table-1",
  requesterType = "member",
): Promise<void> {
  await firestore
    .collection("tableReservations")
    .doc(reservationId)
    .set({
      weeklyTableId,
      requester: {
        type: requesterType,
        memberId,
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

describe("getMyTableReservationsService integration", () => {
  it("returns the authenticated member active reservations", async () => {
    await createAccount("member-uid", "member-1");

    await createReservation(
      "reservation-pending",
      "member-1",
      "pending",
      "table-pending",
    );
    await createReservation(
      "reservation-confirmed",
      "member-1",
      "confirmed",
      "table-confirmed",
    );
    await createReservation(
      "reservation-waitlisted",
      "member-1",
      "waitlisted",
      "table-waitlisted",
    );

    const result = await getMyTableReservationsService(firestore, {
      uid: "member-uid",
    });

    expect(result).toHaveLength(3);
    expect(result).toEqual(
      expect.arrayContaining([
        {
          reservationId: "reservation-pending",
          weeklyTableId: "table-pending",
          status: "pending",
        },
        {
          reservationId: "reservation-confirmed",
          weeklyTableId: "table-confirmed",
          status: "confirmed",
        },
        {
          reservationId: "reservation-waitlisted",
          weeklyTableId: "table-waitlisted",
          status: "waitlisted",
        },
      ]),
    );
  });

  it("does not expose reservations belonging to another member", async () => {
    await createAccount("member-uid", "member-1");

    await createReservation(
      "own-reservation",
      "member-1",
      "pending",
      "table-own",
    );
    await createReservation(
      "other-reservation",
      "member-2",
      "confirmed",
      "table-other",
    );

    const result = await getMyTableReservationsService(firestore, {
      uid: "member-uid",
    });

    expect(result).toEqual([
      {
        reservationId: "own-reservation",
        weeklyTableId: "table-own",
        status: "pending",
      },
    ]);
  });

  it("returns cancelled reservations to their owner", async () => {
    await createAccount("member-uid", "member-1");

    await createReservation(
      "cancelled-reservation",
      "member-1",
      "cancelled",
      "table-cancelled",
    );

    const result = await getMyTableReservationsService(firestore, {
      uid: "member-uid",
    });

    expect(result).toEqual([
      {
        reservationId: "cancelled-reservation",
        weeklyTableId: "table-cancelled",
        status: "cancelled",
      },
    ]);
  });

  it(
    "ignores malformed reservations instead of exposing invalid state",
    async () => {
      await createAccount("member-uid", "member-1");

      await createReservation("invalid-status", "member-1", "unexpected");
      await createReservation("invalid-table", "member-1", "pending", 123);

      const result = await getMyTableReservationsService(firestore, {
        uid: "member-uid",
      });

      expect(result).toEqual([]);
    });

  it(
    "does not return reservations with a different requester type",
    async () => {
      await createAccount("member-uid", "member-1");

      await createReservation(
        "guest-reservation",
        "member-1",
        "pending",
        "table-guest",
        "guest",
      );

      const result = await getMyTableReservationsService(firestore, {
        uid: "member-uid",
      });

      expect(result).toEqual([]);
    });

  it("rejects an account that does not exist", async () => {
    await expect(
      getMyTableReservationsService(firestore, {
        uid: "missing-account",
      }),
    ).rejects.toThrow("ACCOUNT_NOT_FOUND");
  });

  it("rejects an account without a linked member", async () => {
    await createAccount("member-uid");

    await expect(
      getMyTableReservationsService(firestore, {
        uid: "member-uid",
      }),
    ).rejects.toThrow("MEMBER_IDENTITY_NOT_FOUND");
  });

  it("rejects an empty uid", async () => {
    await expect(
      getMyTableReservationsService(firestore, {
        uid: "   ",
      }),
    ).rejects.toThrow("INVALID_UID");
  });
});
