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
  deleteMemberParticipationService,
} from "../../src/memberParticipations/deleteMemberParticipationService";

const projectId =
  "sierpes-del-sur-member-participation-delete-test";

const app = initializeApp(
  {projectId},
  "member-participation-delete-tests",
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

async function seedBase(
  role = "admin",
): Promise<void> {
  await firestore.collection("accounts").doc("admin-uid").set({
    email: "admin@example.com",
    role,
  });

  await firestore.collection("events").doc("event-1").set({
    title: "Evento de prueba",
  });

  await firestore.collection("members").doc("member-1").set({
    displayName: "Socio de prueba",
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

describe("deleteMemberParticipationService integration", () => {
  it("deletes the stable participation document", async () => {
    await seedBase();

    const reference = firestore
      .collection("memberParticipations")
      .doc("event-1__member-1");

    await reference.set({
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player"],
    });

    const result = await deleteMemberParticipationService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: " event-1 ",
        memberId: " member-1 ",
      },
    );

    expect(result).toEqual({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      deleted: true,
    });

    expect((await reference.get()).exists).toBe(false);
  });

  it("rejects a missing participation", async () => {
    await seedBase();

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("PARTICIPATION_NOT_FOUND");
  });

  it("rejects a non-admin account", async () => {
    await seedBase("member");

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player"],
      });

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects a missing event", async () => {
    await seedBase();

    await firestore.collection("events").doc("event-1").delete();

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("EVENT_NOT_FOUND");
  });

  it("rejects a participation with mismatched data", async () => {
    await seedBase();

    await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .set({
        eventId: "another-event",
        memberId: "member-1",
        roles: ["player"],
      });

    await expect(
      deleteMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("PARTICIPATION_MISMATCH");
  });
});
