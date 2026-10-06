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
  getMemberParticipationService,
} from "../../src/memberParticipations/getMemberParticipationService";

const projectId = "sierpes-del-sur-member-participation-reader-service-test";
const app = initializeApp(
  {projectId},
  "member-participation-reader-service-tests",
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
    throw new Error(
      "FIRESTORE_EMULATOR_HOST is required",
    );
  }

  const response = await fetch(
    `http://${host}/emulator/v1/projects/` +
      `${projectId}/databases/(default)/documents`,
    {method: "DELETE"},
  );

  if (!response.ok) {
    throw new Error(
      `Failed to clear Firestore emulator: ${response.status}`,
    );
  }
}

/**
 * Creates an account fixture.
 *
 * @param {string} uid Firebase uid.
 * @param {string} role Application role.
 * @return {Promise<void>} Completion promise.
 */
async function createAccount(
  uid: string,
  role: string,
): Promise<void> {
  await firestore.collection("accounts").doc(uid).set({
    email: `${uid}@example.com`,
    role,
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

describe("getMemberParticipationService integration", () => {
  it("returns an existing stable participation as an admin", async () => {
    await createAccount("admin-uid", "admin");

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player", "staff"],
      });

    const result = await getMemberParticipationService(
      firestore,
      {
        adminUid: " admin-uid ",
        eventId: " event-1 ",
        memberId: " member-1 ",
      },
    );

    expect(result).toEqual({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "staff"],
    });
  });

  it("returns null when the participation does not exist", async () => {
    await createAccount("admin-uid", "admin");

    const result = await getMemberParticipationService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      },
    );

    expect(result).toBeNull();
  });

  it("rejects a missing account", async () => {
    await expect(
      getMemberParticipationService(firestore, {
        adminUid: "missing-admin",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("ACCOUNT_NOT_FOUND");
  });

  it("rejects a non-admin account", async () => {
    await createAccount("member-uid", "member");

    await expect(
      getMemberParticipationService(firestore, {
        adminUid: "member-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects invalid stored roles", async () => {
    await createAccount("admin-uid", "admin");

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["invalid-role"],
      });

    await expect(
      getMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_PARTICIPATION_DATA");
  });
});
