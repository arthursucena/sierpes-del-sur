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
  listEventParticipationsService,
} from "../../src/memberParticipations/listEventParticipationsService";

const projectId = "sierpes-del-sur-event-participations-list-test";
const app = initializeApp(
  {projectId},
  "event-participations-list-tests",
);

let firestore: Firestore;

async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;

  if (!host) {
    throw new Error("FIRESTORE_EMULATOR_HOST is required");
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

describe("listEventParticipationsService integration", () => {
  it("lists only participations from the requested event", async () => {
    await createAccount("admin-uid", "admin");

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player", "staff"],
      });

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-2")
      .set({
        eventId: "event-1",
        memberId: "member-2",
        roles: ["game-master"],
      });

    await firestore
      .collection("memberParticipations")
      .doc("event-2__member-3")
      .set({
        eventId: "event-2",
        memberId: "member-3",
        roles: ["assistant"],
      });

    const result = await listEventParticipationsService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: " event-1 ",
      },
    );

    expect(result).toHaveLength(2);

    expect(result).toEqual(
      expect.arrayContaining([
        {
          participationId: "event-1__member-1",
          eventId: "event-1",
          memberId: "member-1",
          roles: ["player", "staff"],
        },
        {
          participationId: "event-1__member-2",
          eventId: "event-1",
          memberId: "member-2",
          roles: ["game-master"],
        },
      ]),
    );
  });

  it("returns an empty list when the event has no participations", async () => {
    await createAccount("admin-uid", "admin");

    const result = await listEventParticipationsService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: "event-1",
      },
    );

    expect(result).toEqual([]);
  });

  it("rejects a missing account", async () => {
    await expect(
      listEventParticipationsService(firestore, {
        adminUid: "missing-admin",
        eventId: "event-1",
      }),
    ).rejects.toThrow("ACCOUNT_NOT_FOUND");
  });

  it("rejects a non-admin account", async () => {
    await createAccount("member-uid", "member");

    await expect(
      listEventParticipationsService(firestore, {
        adminUid: "member-uid",
        eventId: "event-1",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects invalid stored participation data", async () => {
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
      listEventParticipationsService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
      }),
    ).rejects.toThrow("INVALID_PARTICIPATION_DATA");
  });
});
