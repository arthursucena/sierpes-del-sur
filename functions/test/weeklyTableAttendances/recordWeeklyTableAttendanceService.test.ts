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
  recordWeeklyTableAttendanceService,
} from "../../src/weeklyTableAttendances/recordWeeklyTableAttendanceService";

const projectId = "sierpes-del-sur-weekly-attendance-test";

const app = initializeApp(
  {projectId},
  "weekly-attendance-test",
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

async function seedBaseData(
  sessionStatus: "scheduled" | "cancelled" = "scheduled",
): Promise<void> {
  await Promise.all([
    db.collection("accounts").doc("admin-1").set({
      email: "admin@sierpes.local",
      role: "admin",
    }),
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
    db.collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .set({
        weeklyTableId: "demo-dnd",
        localDate: "2026-10-09",
        title: "La última puerta",
        system: "Dungeons & Dragons",
        gameMasterName: "DM histórico",
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: "Sierpes del Sur",
        status: sessionStatus,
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

describe("recordWeeklyTableAttendanceService", () => {
  it("creates current attendance, revision and immutable fact atomically", async () => {
    const result = await recordWeeklyTableAttendanceService(
      db,
      {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
        source: "manual",
      },
    );

    expect(result.created).toBe(true);
    expect(result.attendance).toEqual({
      sessionId: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      memberId: "member-1",
      source: "manual",
      subjectSnapshot: {
        localDate: "2026-10-09",
        title: "La última puerta",
        system: "Dungeons & Dragons",
        gameMasterName: "DM histórico",
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: "Sierpes del Sur",
      },
    });

    const attendanceSnapshot = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendances")
      .doc("member-1")
      .get();

    expect(attendanceSnapshot.exists).toBe(true);
    expect(attendanceSnapshot.get("sessionId"))
      .toBe("demo-dnd__2026-10-09");
    expect(attendanceSnapshot.get("weeklyTableId"))
      .toBe("demo-dnd");
    expect(attendanceSnapshot.get("memberId"))
      .toBe("member-1");
    expect(attendanceSnapshot.get("source")).toBe("manual");
    expect(attendanceSnapshot.get("recordedBy")).toBe("admin-1");
    expect(attendanceSnapshot.get("recordedAt")).toBeDefined();

    const revisionSnapshot = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendanceRevisions")
      .doc("member-1")
      .get();

    expect(revisionSnapshot.data()).toEqual({
      revision: 1,
    });

    const activities = await db
      .collection("memberActivityEvents")
      .where("memberId", "==", "member-1")
      .get();

    expect(activities.size).toBe(1);

    const activity = activities.docs[0].data();

    expect(activity.kind).toBe("weekly-table-attendance");
    expect(activity.action).toBe("recorded");
    expect(activity.sessionId).toBe(
      "demo-dnd__2026-10-09",
    );
    expect(activity.weeklyTableId).toBe("demo-dnd");
    expect(activity.aggregateRevision).toBe(1);
    expect(activity.source).toBe("manual");
    expect(activity.actorUid).toBe("admin-1");
    expect(activity.occurredAt).toBeDefined();
  });

  it("reuses an existing attendance without another write", async () => {
    const input = {
      adminUid: "admin-1",
      sessionId: "demo-dnd__2026-10-09",
      memberId: "member-1",
      source: "manual" as const,
    };

    const first = await recordWeeklyTableAttendanceService(
      db,
      input,
    );

    const second = await recordWeeklyTableAttendanceService(
      db,
      {
        ...input,
        source: "rfid",
      },
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.attendance.source).toBe("manual");

    const revisionSnapshot = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendanceRevisions")
      .doc("member-1")
      .get();

    expect(revisionSnapshot.get("revision")).toBe(1);

    const activities = await db
      .collection("memberActivityEvents")
      .where("memberId", "==", "member-1")
      .get();

    expect(activities.size).toBe(1);
  });

  it("rejects a cancelled session without writing attendance", async () => {
    await clearFirestore();
    await seedBaseData("cancelled");

    await expect(
      recordWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
        source: "manual",
      }),
    ).rejects.toThrow("WEEKLY_TABLE_SESSION_CANCELLED");

    const attendanceSnapshot = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendances")
      .doc("member-1")
      .get();

    expect(attendanceSnapshot.exists).toBe(false);

    const activities = await db
      .collection("memberActivityEvents")
      .get();

    expect(activities.empty).toBe(true);
  });

  it("rejects a malformed existing revision without writing", async () => {
    await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendanceRevisions")
      .doc("member-1")
      .set({
        unexpected: true,
      });

    await expect(
      recordWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
        source: "manual",
      }),
    ).rejects.toThrow(
      "INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION",
    );

    const attendanceSnapshot = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendances")
      .doc("member-1")
      .get();

    expect(attendanceSnapshot.exists).toBe(false);

    const activities = await db
      .collection("memberActivityEvents")
      .get();

    expect(activities.empty).toBe(true);
  });

  it("rejects a non-admin account", async () => {
    await expect(
      recordWeeklyTableAttendanceService(db, {
        adminUid: "member-user",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
        source: "manual",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });

  it("rejects a missing member", async () => {
    await expect(
      recordWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "missing-member",
        source: "manual",
      }),
    ).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("rejects a missing session", async () => {
    await expect(
      recordWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "missing-session",
        memberId: "member-1",
        source: "manual",
      }),
    ).rejects.toThrow("WEEKLY_TABLE_SESSION_NOT_FOUND");
  });
});
