import {deleteApp, initializeApp} from "firebase-admin/app";
import {
  Firestore,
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
  getMyMemberLegajoService,
} from "../../src/memberLegajo/getMyMemberLegajoService";

const projectId = "sierpes-del-sur-my-member-legajo-test";
const app = initializeApp(
  {projectId},
  "my-member-legajo-test",
);

let db: Firestore;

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

async function seedBaseData(): Promise<void> {
  await Promise.all([
    db.collection("accounts").doc("member-user").set({
      email: "member@sierpes.local",
      role: "member",
      memberId: "member-1",
    }),
    db.collection("members").doc("member-1").set({
      displayName: "Socio de Prueba",
      email: "member@sierpes.local",
      status: "active",
      joinedAt: "2026-01-15",
    }),
  ]);
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error(
      "Integration tests must run against the Firestore emulator",
    );
  }

  db = getFirestore(app);
});

beforeEach(async () => {
  await clearFirestore();
  await seedBaseData();
});

afterAll(async () => {
  await deleteApp(app);
});

describe("getMyMemberLegajoService", () => {
  it("derives the member exclusively from the authenticated uid", async () => {
    const result = await getMyMemberLegajoService(db, {
      uid: "member-user",
    });

    expect(result).toEqual({
      memberId: "member-1",
      displayName: "Socio de Prueba",
      email: "member@sierpes.local",
      status: "active",
      joinedAt: "2026-01-15",
      eventParticipations: [],
      weeklyTableReservations: [],
      weeklyTableAttendances: [],
    });
  });

  it("rejects an account without member identity", async () => {
    await db.collection("accounts").doc("visitor-user").set({
      email: "visitor@sierpes.local",
      role: "visitor",
    });

    await expect(
      getMyMemberLegajoService(db, {
        uid: "visitor-user",
      }),
    ).rejects.toThrow("MEMBER_IDENTITY_REQUIRED");
  });

  it("rejects a missing canonical member", async () => {
    await db.collection("accounts").doc("orphan-user").set({
      email: "orphan@sierpes.local",
      role: "member",
      memberId: "missing-member",
    });

    await expect(
      getMyMemberLegajoService(db, {
        uid: "orphan-user",
      }),
    ).rejects.toThrow("MEMBER_NOT_FOUND");
  });
});
