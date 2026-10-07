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
  listWeeklyTableSessionAttendancesService,
} from "../../src/weeklyTableAttendances/listWeeklyTableSessionAttendancesService";

const projectId = "sierpes-del-sur-weekly-attendance-list-test";
const app = initializeApp(
  {projectId},
  "weekly-attendance-list-tests",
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

async function createSession(sessionId: string): Promise<void> {
  await firestore
    .collection("weeklyTableSessions")
    .doc(sessionId)
    .set({
      weeklyTableId: "table-1",
      localDate: "2026-10-09",
      title: "Mesa de prueba",
      system: "Sistema de prueba",
      gameMasterName: "GM de prueba",
      startsAt: "21:00",
      timeZone: "America/Argentina/Cordoba",
      status: "scheduled",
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

describe("listWeeklyTableSessionAttendancesService integration", () => {
  it("lists only attendances from the requested session", async () => {
    await createAccount("admin-uid", "admin");
    await createSession("table-1__2026-10-09");
    await createSession("table-1__2026-10-16");

    await firestore
      .collection("weeklyTableSessions")
      .doc("table-1__2026-10-09")
      .collection("attendances")
      .doc("member-1")
      .set({
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member-1",
        source: "manual",
      });

    await firestore
      .collection("weeklyTableSessions")
      .doc("table-1__2026-10-09")
      .collection("attendances")
      .doc("member-2")
      .set({
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member-2",
        source: "rfid",
      });

    await firestore
      .collection("weeklyTableSessions")
      .doc("table-1__2026-10-16")
      .collection("attendances")
      .doc("member-3")
      .set({
        sessionId: "table-1__2026-10-16",
        weeklyTableId: "table-1",
        memberId: "member-3",
        source: "manual",
      });

    const result = await listWeeklyTableSessionAttendancesService(
      firestore,
      {
        adminUid: "admin-uid",
        sessionId: " table-1__2026-10-09 ",
      },
    );

    expect(result).toHaveLength(2);
    expect(result).toEqual(
      expect.arrayContaining([
        {
          sessionId: "table-1__2026-10-09",
          weeklyTableId: "table-1",
          memberId: "member-1",
          source: "manual",
        },
        {
          sessionId: "table-1__2026-10-09",
          weeklyTableId: "table-1",
          memberId: "member-2",
          source: "rfid",
        },
      ]),
    );
  });

  it("returns an empty list when the session has no attendances", async () => {
    await createAccount("admin-uid", "admin");
    await createSession("table-1__2026-10-09");

    await expect(
      listWeeklyTableSessionAttendancesService(firestore, {
        adminUid: "admin-uid",
        sessionId: "table-1__2026-10-09",
      }),
    ).resolves.toEqual([]);
  });

  it("rejects a missing account", async () => {
    await createSession("table-1__2026-10-09");

    await expect(
      listWeeklyTableSessionAttendancesService(firestore, {
        adminUid: "missing-admin",
        sessionId: "table-1__2026-10-09",
      }),
    ).rejects.toThrow("ACCOUNT_NOT_FOUND");
  });

  it("rejects a non-admin account", async () => {
    await createAccount("member-uid", "member");
    await createSession("table-1__2026-10-09");

    await expect(
      listWeeklyTableSessionAttendancesService(firestore, {
        adminUid: "member-uid",
        sessionId: "table-1__2026-10-09",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects a missing session", async () => {
    await createAccount("admin-uid", "admin");

    await expect(
      listWeeklyTableSessionAttendancesService(firestore, {
        adminUid: "admin-uid",
        sessionId: "table-1__2026-10-09",
      }),
    ).rejects.toThrow("WEEKLY_TABLE_SESSION_NOT_FOUND");
  });

  it("rejects corrupted stored attendance data", async () => {
    await createAccount("admin-uid", "admin");
    await createSession("table-1__2026-10-09");

    await firestore
      .collection("weeklyTableSessions")
      .doc("table-1__2026-10-09")
      .collection("attendances")
      .doc("member-1")
      .set({
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member-1",
        source: "invalid",
      });

    await expect(
      listWeeklyTableSessionAttendancesService(firestore, {
        adminUid: "admin-uid",
        sessionId: "table-1__2026-10-09",
      }),
    ).rejects.toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE");
  });
});
