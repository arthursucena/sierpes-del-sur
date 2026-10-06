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
  buildMemberParticipationId,
  recordMemberParticipationService,
} from "../../src/memberParticipations/recordMemberParticipationService";

const projectId = "sierpes-del-sur-member-participation-service-test";
const app = initializeApp(
  {projectId},
  "member-participation-service-tests",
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

/**
 * Creates an event fixture.
 *
 * @param {string} eventId Event identifier.
 * @return {Promise<void>} Completion promise.
 */
async function createEvent(eventId: string): Promise<void> {
  await firestore.collection("events").doc(eventId).set({
    title: "Evento de prueba",
  });
}

/**
 * Creates a member fixture.
 *
 * @param {string} memberId Member identifier.
 * @return {Promise<void>} Completion promise.
 */
async function createMember(memberId: string): Promise<void> {
  await firestore.collection("members").doc(memberId).set({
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

describe("recordMemberParticipationService integration", () => {
  it("records participation as an admin", async () => {
    await createAccount("admin-uid", "admin");
    await createEvent("event-1");
    await createMember("member-1");

    const result = await recordMemberParticipationService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: " event-1 ",
        memberId: " member-1 ",
        roles: ["player", "staff", "player"],
      },
    );

    expect(result).toEqual({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "staff"],
      created: true,
    });

    const snapshot = await firestore
      .collection("memberParticipations")
      .doc("event-1__member-1")
      .get();

    expect(snapshot.exists).toBe(true);
    expect(snapshot.get("eventId")).toBe("event-1");
    expect(snapshot.get("memberId")).toBe("member-1");
    expect(snapshot.get("roles")).toEqual(["player", "staff"]);
    expect(snapshot.get("createdAt")).toBeDefined();
    expect(snapshot.get("updatedAt")).toBeDefined();
  });

  it("updates the stable participation instead of duplicating it", async () => {
    await createAccount("admin-uid", "admin");
    await createEvent("event-1");
    await createMember("member-1");

    const first = await recordMemberParticipationService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player"],
      },
    );

    const second = await recordMemberParticipationService(
      firestore,
      {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "member-1",
        roles: ["game-master"],
      },
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.participationId).toBe(first.participationId);

    const snapshot = await firestore
      .collection("memberParticipations")
      .doc(first.participationId)
      .get();

    expect(snapshot.get("roles")).toEqual(["game-master"]);

    const allParticipations = await firestore
      .collection("memberParticipations")
      .get();

    expect(allParticipations.size).toBe(1);
  });

  it("rejects a non-admin account", async () => {
    await createAccount("member-uid", "member");
    await createEvent("event-1");
    await createMember("member-1");

    await expect(
      recordMemberParticipationService(firestore, {
        adminUid: "member-uid",
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player"],
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects a missing event", async () => {
    await createAccount("admin-uid", "admin");
    await createMember("member-1");

    await expect(
      recordMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "missing-event",
        memberId: "member-1",
        roles: ["player"],
      }),
    ).rejects.toThrow("EVENT_NOT_FOUND");
  });

  it("rejects a missing member", async () => {
    await createAccount("admin-uid", "admin");
    await createEvent("event-1");

    await expect(
      recordMemberParticipationService(firestore, {
        adminUid: "admin-uid",
        eventId: "event-1",
        memberId: "missing-member",
        roles: ["player"],
      }),
    ).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("builds a stable participation id", () => {
    expect(
      buildMemberParticipationId("event-1", "member-1"),
    ).toBe("event-1__member-1");
  });
});
