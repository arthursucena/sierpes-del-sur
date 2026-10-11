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
  createWeeklyTableSessionService,
} from "../../src/weeklyTableSessions/createWeeklyTableSessionService";

const projectId = "sierpes-del-sur-weekly-session-test";
const app = initializeApp({projectId}, "weekly-session-test");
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

async function seedWeeklyTable(
  overrides: Record<string, unknown> = {},
) {
  await db.collection("weeklyTables").doc("demo-dnd").set({
    title: "La última puerta",
    system: "Dungeons & Dragons",
    gameMasterName: "DM de prueba",
    weekday: 5,
    startsAt: "21:00",
    timeZone: "America/Argentina/Cordoba",
    locationName: "Sierpes del Sur",
    capacity: 5,
    confirmedCount: 0,
    beginnerFriendly: true,
    status: "open",
    ...overrides,
  });
}

describe("createWeeklyTableSessionService", () => {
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

  it("crea una sesión desde estado confiable de la mesa", async () => {
    await seedAdmin();
    await seedWeeklyTable();

    const result = await createWeeklyTableSessionService(db, {
      adminUid: "admin-1",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
    });

    expect(result.created).toBe(true);
    expect(result.session).toEqual({
      id: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
      title: "La última puerta",
      system: "Dungeons & Dragons",
      gameMasterName: "DM de prueba",
      startsAt: "21:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
      status: "scheduled",
    });

    const stored = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .get();

    expect(stored.exists).toBe(true);
    expect(stored.get("createdBy")).toBe("admin-1");
    expect(stored.get("createdAt")).toBeDefined();
  });

  it("es idempotente y preserva el snapshot histórico existente", async () => {
    await seedAdmin();
    await seedWeeklyTable();

    const first = await createWeeklyTableSessionService(db, {
      adminUid: "admin-1",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
    });

    await seedWeeklyTable({
      title: "Nuevo nombre",
      gameMasterName: "Otro GM",
      startsAt: "22:00",
    });

    const second = await createWeeklyTableSessionService(db, {
      adminUid: "admin-1",
      weeklyTableId: "demo-dnd",
      localDate: "2026-10-09",
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.session.title).toBe("La última puerta");
    expect(second.session.gameMasterName).toBe("DM de prueba");
    expect(second.session.startsAt).toBe("21:00");
  });

  it("rechaza una fecha fuera del día recurrente", async () => {
    await seedAdmin();
    await seedWeeklyTable();

    await expect(
      createWeeklyTableSessionService(db, {
        adminUid: "admin-1",
        weeklyTableId: "demo-dnd",
        localDate: "2026-10-08",
      }),
    ).rejects.toThrow("WEEKLY_TABLE_SESSION_DATE_MISMATCH");
  });

  it("rechaza una cuenta que no es admin", async () => {
    await seedMemberAccount();
    await seedWeeklyTable();

    await expect(
      createWeeklyTableSessionService(db, {
        adminUid: "member-1",
        weeklyTableId: "demo-dnd",
        localDate: "2026-10-09",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rechaza una mesa inexistente", async () => {
    await seedAdmin();

    await expect(
      createWeeklyTableSessionService(db, {
        adminUid: "admin-1",
        weeklyTableId: "missing",
        localDate: "2026-10-09",
      }),
    ).rejects.toThrow("WEEKLY_TABLE_NOT_FOUND");
  });

  it("rechaza una sesión persistida con estado inválido", async () => {
    await seedAdmin();
    await seedWeeklyTable();

    await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .set({
        weeklyTableId: "demo-dnd",
        localDate: "2026-10-09",
        title: "La última puerta",
        system: "Dungeons & Dragons",
        gameMasterName: "DM de prueba",
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        status: "broken",
      });

    await expect(
      createWeeklyTableSessionService(db, {
        adminUid: "admin-1",
        weeklyTableId: "demo-dnd",
        localDate: "2026-10-09",
      }),
    ).rejects.toThrow("INVALID_WEEKLY_TABLE_SESSION");
  });
});
