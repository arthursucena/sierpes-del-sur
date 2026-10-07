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
import {
  removeWeeklyTableAttendanceService,
} from "../../src/weeklyTableAttendances/removeWeeklyTableAttendanceService";

const projectId =
  "sierpes-del-sur-weekly-attendance-remove-test";

const app = initializeApp(
  {projectId},
  "weekly-attendance-remove-test",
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
  status: "scheduled" | "cancelled" = "scheduled",
): Promise<void> {
  await Promise.all([
    db.collection("accounts").doc("admin-1").set({
      email: "admin@sierpes.local",
      role: "admin",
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
        status,
      }),
  ]);
}

async function record(
  source: "manual" | "rfid" = "manual",
): Promise<void> {
  await recordWeeklyTableAttendanceService(db, {
    adminUid: "admin-1",
    sessionId: "demo-dnd__2026-10-09",
    memberId: "member-1",
    source,
  });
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

describe("removeWeeklyTableAttendanceService", () => {
  it("removes current state and appends revision two", async () => {
    await record();

    const result = await removeWeeklyTableAttendanceService(
      db,
      {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
      },
    );

    expect(result).toEqual({
      sessionId: "demo-dnd__2026-10-09",
      weeklyTableId: "demo-dnd",
      memberId: "member-1",
      deleted: true,
    });

    const sessionRef = db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09");

    const attendance = await sessionRef
      .collection("attendances")
      .doc("member-1")
      .get();

    expect(attendance.exists).toBe(false);

    const revision = await sessionRef
      .collection("attendanceRevisions")
      .doc("member-1")
      .get();

    expect(revision.get("revision")).toBe(2);

    const activities = await db
      .collection("memberActivityEvents")
      .where("memberId", "==", "member-1")
      .get();

    expect(activities.size).toBe(2);

    const facts = activities.docs
      .map((document) => document.data())
      .sort(
        (left, right) =>
          left.aggregateRevision - right.aggregateRevision,
      );

    expect(
      facts.map((fact) => ({
        action: fact.action,
        revision: fact.aggregateRevision,
        source: fact.source,
      })),
    ).toEqual([
      {
        action: "recorded",
        revision: 1,
        source: "manual",
      },
      {
        action: "removed",
        revision: 2,
        source: "manual",
      },
    ]);
  });

  it("allows correction even when the session is later cancelled", async () => {
    await record();

    await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .update({
        status: "cancelled",
      });

    await expect(
      removeWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
      }),
    ).resolves.toMatchObject({
      deleted: true,
    });
  });

  it("rejects removal when current attendance does not exist", async () => {
    await expect(
      removeWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
      }),
    ).rejects.toThrow(
      "WEEKLY_TABLE_ATTENDANCE_NOT_FOUND",
    );
  });

  it("rejects malformed revision without deleting current state", async () => {
    await record();

    const sessionRef = db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09");

    await sessionRef
      .collection("attendanceRevisions")
      .doc("member-1")
      .set({
        unexpected: true,
      });

    await expect(
      removeWeeklyTableAttendanceService(db, {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
      }),
    ).rejects.toThrow(
      "INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION",
    );

    const attendance = await sessionRef
      .collection("attendances")
      .doc("member-1")
      .get();

    expect(attendance.exists).toBe(true);
  });

  it("supports record remove record as revisions one two three", async () => {
    await record("manual");

    await removeWeeklyTableAttendanceService(db, {
      adminUid: "admin-1",
      sessionId: "demo-dnd__2026-10-09",
      memberId: "member-1",
    });

    const third = await recordWeeklyTableAttendanceService(
      db,
      {
        adminUid: "admin-1",
        sessionId: "demo-dnd__2026-10-09",
        memberId: "member-1",
        source: "rfid",
      },
    );

    expect(third.created).toBe(true);
    expect(third.attendance.source).toBe("rfid");

    const revision = await db
      .collection("weeklyTableSessions")
      .doc("demo-dnd__2026-10-09")
      .collection("attendanceRevisions")
      .doc("member-1")
      .get();

    expect(revision.get("revision")).toBe(3);

    const activities = await db
      .collection("memberActivityEvents")
      .where("memberId", "==", "member-1")
      .get();

    const facts = activities.docs
      .map((document) => document.data())
      .sort(
        (left, right) =>
          left.aggregateRevision - right.aggregateRevision,
      );

    expect(
      facts.map((fact) => [
        fact.action,
        fact.aggregateRevision,
        fact.source,
      ]),
    ).toEqual([
      ["recorded", 1, "manual"],
      ["removed", 2, "manual"],
      ["recorded", 3, "rfid"],
    ]);
  });
});
