import {deleteApp, initializeApp} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  listWeeklyTableSessionsService,
} from "../../src/weeklyTableSessions/listWeeklyTableSessionsService";

const projectId = "sierpes-del-sur-weekly-session-list-test";
const app = initializeApp({projectId}, "weekly-session-list-test");
const db = getFirestore(app);

async function clearTestProject() {
  const host = process.env.FIRESTORE_EMULATOR_HOST;

  if (!host) {
    throw new Error("FIRESTORE_EMULATOR_HOST_REQUIRED");
  }

  const response = await fetch(
    `http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    {method: "DELETE"},
  );

  if (!response.ok) {
    throw new Error(`FIRESTORE_CLEAR_FAILED_${response.status}`);
  }
}

async function seedAdmin() {
  await db.collection("accounts").doc("admin-1").set({
    email: "admin@sierpes.local",
    role: "admin",
  });
}

async function seedMemberAccount() {
  await db.collection("accounts").doc("member-1").set({
    email: "member@sierpes.local",
    role: "member",
  });
}

async function seedSession(
  id: string,
  weeklyTableId: string,
  localDate: string,
  title: string,
) {
  await db.collection("weeklyTableSessions").doc(id).set({
    weeklyTableId,
    localDate,
    title,
    system: "Dungeons & Dragons",
    gameMasterName: "DM de prueba",
    startsAt: "21:00",
    timeZone: "America/Argentina/Cordoba",
    locationName: "Sierpes del Sur",
    status: "scheduled",
  });
}

describe("listWeeklyTableSessionsService integration", () => {
  beforeAll(() => {
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
      throw new Error("FIRESTORE_EMULATOR_HOST_REQUIRED");
    }
  });

  beforeEach(async () => {
    await clearTestProject();
  });

  afterAll(async () => {
    await deleteApp(app);
  });

  it("lists sessions in deterministic date and id order", async () => {
    await seedAdmin();

    await seedSession(
      "table-b__2026-10-16",
      "table-b",
      "2026-10-16",
      "Mesa B",
    );
    await seedSession(
      "table-b__2026-10-09",
      "table-b",
      "2026-10-09",
      "Mesa B",
    );
    await seedSession(
      "table-a__2026-10-09",
      "table-a",
      "2026-10-09",
      "Mesa A",
    );

    const result = await listWeeklyTableSessionsService(db, {
      adminUid: "admin-1",
    });

    expect(result.map((session) => session.id)).toEqual([
      "table-a__2026-10-09",
      "table-b__2026-10-09",
      "table-b__2026-10-16",
    ]);
  });

  it("returns an empty list when there are no sessions", async () => {
    await seedAdmin();

    await expect(
      listWeeklyTableSessionsService(db, {
        adminUid: "admin-1",
      }),
    ).resolves.toEqual([]);
  });

  it("rejects a missing account", async () => {
    await expect(
      listWeeklyTableSessionsService(db, {
        adminUid: "missing",
      }),
    ).rejects.toThrow("ACCOUNT_NOT_FOUND");
  });

  it("rejects a non-admin account", async () => {
    await seedMemberAccount();

    await expect(
      listWeeklyTableSessionsService(db, {
        adminUid: "member-1",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects corrupted persisted sessions", async () => {
    await seedAdmin();

    await db
      .collection("weeklyTableSessions")
      .doc("table-a__2026-10-09")
      .set({
        weeklyTableId: "table-a",
        localDate: "2026-10-09",
        title: "Mesa A",
        system: "Dungeons & Dragons",
        gameMasterName: "DM de prueba",
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        status: "broken",
      });

    await expect(
      listWeeklyTableSessionsService(db, {
        adminUid: "admin-1",
      }),
    ).rejects.toThrow("INVALID_WEEKLY_TABLE_SESSION");
  });
});
