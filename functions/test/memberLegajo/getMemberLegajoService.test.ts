import {deleteApp, initializeApp} from "firebase-admin/app";
import {
  Firestore,
  Timestamp,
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
  getMemberLegajoService,
} from "../../src/memberLegajo/getMemberLegajoService";

const projectId = "sierpes-del-sur-member-legajo-test";
const app = initializeApp(
  {projectId},
  "member-legajo-test",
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
  ]);
}

async function createActivity(
  id: string,
  data: Record<string, unknown>,
  seconds: number,
): Promise<void> {
  await db.collection("memberActivityEvents").doc(id).set({
    ...data,
    occurredAt: new Timestamp(seconds, 0),
  });
}

const tableSnapshot = {
  title: "Mesa histórica",
  system: "Dungeons & Dragons",
  gameMasterName: "DM histórico",
  weekday: 5,
  startsAt: "21:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
};

const eventSnapshot = {
  title: "Evento histórico",
  startsAt: "2026-10-31T20:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
};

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

describe("getMemberLegajoService", () => {
  it("returns member identity with empty semantic projections", async () => {
    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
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

    expect(result).not.toHaveProperty("activityHistory");
  });

  it("projects independent aggregates by causal revision", async () => {
    await createActivity(
      "table-confirmed",
      {
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        actorUid: "admin-1",
        subjectSnapshot: tableSnapshot,
      },
      100,
    );

    await createActivity(
      "event-updated",
      {
        kind: "event-participation",
        action: "roles-updated",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 2,
        roles: ["player", "staff"],
        actorUid: "admin-1",
        subjectSnapshot: eventSnapshot,
      },
      100,
    );

    await createActivity(
      "table-requested",
      {
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "member-user",
        subjectSnapshot: tableSnapshot,
      },
      300,
    );

    await createActivity(
      "event-recorded",
      {
        kind: "event-participation",
        action: "recorded",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        actorUid: "admin-1",
        subjectSnapshot: eventSnapshot,
      },
      300,
    );

    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
    });

    expect(result.eventParticipations).toEqual([
      {
        eventId: "event-1",
        participationId: "event-1__member-1",
        roles: ["player", "staff"],
        subjectSnapshot: eventSnapshot,
      },
    ]);

    expect(result.weeklyTableReservations).toEqual([
      {
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        status: "confirmed",
        subjectSnapshot: tableSnapshot,
      },
    ]);
  });

  it("projects a weekly table attendance from immutable facts", async () => {
    const attendanceSnapshot = {
      localDate: "2026-10-09",
      title: "La última puerta",
      system: "Dungeons & Dragons",
      gameMasterName: "DM histórico",
      startsAt: "21:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    };

    await createActivity(
      "attendance-recorded",
      {
        kind: "weekly-table-attendance",
        action: "recorded",
        memberId: "member-1",
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        aggregateRevision: 1,
        source: "manual",
        actorUid: "admin-1",
        subjectSnapshot: attendanceSnapshot,
      },
      100,
    );

    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
    });

    expect(result.weeklyTableAttendances).toEqual([
      {
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        source: "manual",
        subjectSnapshot: attendanceSnapshot,
      },
    ]);
  });

  it("rejects malformed weekly table attendance facts", async () => {
    await createActivity(
      "invalid-attendance",
      {
        kind: "weekly-table-attendance",
        action: "recorded",
        memberId: "member-1",
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        aggregateRevision: 1,
        source: "manual",
        actorUid: "admin-1",
        subjectSnapshot: {
          localDate: "2026-02-30",
          title: "La última puerta",
          system: "Dungeons & Dragons",
          gameMasterName: "DM histórico",
          startsAt: "21:00",
          timeZone: "America/Argentina/Cordoba",
        },
      },
      100,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("maps impossible attendance causality to invalid activity data", async () => {
    await createActivity(
      "attendance-removed",
      {
        kind: "weekly-table-attendance",
        action: "removed",
        memberId: "member-1",
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        aggregateRevision: 1,
        source: "manual",
        actorUid: "admin-1",
        subjectSnapshot: {
          localDate: "2026-10-09",
          title: "La última puerta",
          system: "Dungeons & Dragons",
          gameMasterName: "DM histórico",
          startsAt: "21:00",
          timeZone: "America/Argentina/Cordoba",
        },
      },
      100,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("projects a cancelled reservation as no active reservation", async () => {
    for (const [id, action, revision] of [
      ["requested", "requested", 1],
      ["waitlisted", "waitlisted", 2],
      ["confirmed", "confirmed", 3],
      ["cancelled", "cancelled", 4],
    ] as const) {
      await createActivity(
        id,
        {
          kind: "weekly-table-reservation",
          action,
          memberId: "member-1",
          weeklyTableId: "table-1",
          reservationId: "reservation-1",
          aggregateRevision: revision,
          actorUid: "admin-1",
          subjectSnapshot: tableSnapshot,
        },
        revision * 100,
      );
    }

    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
    });

    expect(result.weeklyTableReservations).toEqual([]);
  });

  it("projects a removed event participation as no active participation", async () => {
    for (const [id, action, roles, revision] of [
      ["recorded", "recorded", ["player"], 1],
      ["updated", "roles-updated", ["game-master"], 2],
      ["removed", "removed", ["game-master"], 3],
    ] as const) {
      await createActivity(
        id,
        {
          kind: "event-participation",
          action,
          memberId: "member-1",
          eventId: "event-1",
          participationId: "event-1__member-1",
          aggregateRevision: revision,
          roles,
          actorUid: "admin-1",
          subjectSnapshot: eventSnapshot,
        },
        revision * 100,
      );
    }

    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
    });

    expect(result.eventParticipations).toEqual([]);
  });

  it("does not depend on current event or weekly table documents", async () => {
    await createActivity(
      "historical-event",
      {
        kind: "event-participation",
        action: "recorded",
        memberId: "member-1",
        eventId: "deleted-event",
        participationId: "deleted-event__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        actorUid: "admin-1",
        subjectSnapshot: {
          ...eventSnapshot,
          title: "Evento que ya no existe",
        },
      },
      100,
    );

    await createActivity(
      "historical-table-requested",
      {
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-1",
        weeklyTableId: "deleted-table",
        reservationId: "deleted-reservation",
        aggregateRevision: 1,
        actorUid: "member-user",
        subjectSnapshot: {
          ...tableSnapshot,
          title: "Mesa que ya no existe",
        },
      },
      200,
    );

    await createActivity(
      "historical-table-cancelled",
      {
        kind: "weekly-table-reservation",
        action: "cancelled",
        memberId: "member-1",
        weeklyTableId: "deleted-table",
        reservationId: "deleted-reservation",
        aggregateRevision: 2,
        actorUid: "member-user",
        subjectSnapshot: {
          ...tableSnapshot,
          title: "Mesa que ya no existe",
        },
      },
      300,
    );

    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
    });

    expect(result.eventParticipations).toEqual([
      {
        eventId: "deleted-event",
        participationId: "deleted-event__member-1",
        roles: ["player"],
        subjectSnapshot: {
          ...eventSnapshot,
          title: "Evento que ya no existe",
        },
      },
    ]);

    expect(result.weeklyTableReservations).toEqual([]);
  });

  it("ignores activity facts from another member", async () => {
    await createActivity(
      "other-member",
      {
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: "member-other",
        weeklyTableId: "table-other",
        reservationId: "reservation-other",
        aggregateRevision: 99,
        actorUid: "admin-1",
        subjectSnapshot: tableSnapshot,
      },
      100,
    );

    const result = await getMemberLegajoService(db, {
      adminUid: "admin-1",
      memberId: "member-1",
    });

    expect(result.eventParticipations).toEqual([]);
    expect(result.weeklyTableReservations).toEqual([]);
  });

  it("rejects malformed immutable activity data", async () => {
    await createActivity(
      "invalid-activity",
      {
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "admin-1",
        subjectSnapshot: {
          ...tableSnapshot,
          title: "",
        },
      },
      100,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("rejects an activity without aggregate revision", async () => {
    await createActivity(
      "missing-revision",
      {
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        actorUid: "member-user",
        subjectSnapshot: tableSnapshot,
      },
      100,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("rejects a gap in aggregate revisions", async () => {
    await createActivity(
      "revision-1",
      {
        kind: "event-participation",
        action: "recorded",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        actorUid: "admin-1",
        subjectSnapshot: eventSnapshot,
      },
      100,
    );

    await createActivity(
      "revision-3",
      {
        kind: "event-participation",
        action: "roles-updated",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 3,
        roles: ["staff"],
        actorUid: "admin-1",
        subjectSnapshot: eventSnapshot,
      },
      200,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("rejects duplicate aggregate revisions", async () => {
    await createActivity(
      "duplicate-a",
      {
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "member-user",
        subjectSnapshot: tableSnapshot,
      },
      100,
    );

    await createActivity(
      "duplicate-b",
      {
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "admin-1",
        subjectSnapshot: tableSnapshot,
      },
      200,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("rejects a causally impossible activity sequence", async () => {
    await createActivity(
      "confirmed-without-request",
      {
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "admin-1",
        subjectSnapshot: tableSnapshot,
      },
      100,
    );

    await expect(
      getMemberLegajoService(db, {
        adminUid: "admin-1",
        memberId: "member-1",
      }),
    ).rejects.toThrow("INVALID_MEMBER_ACTIVITY_DATA");
  });

  it("rejects a non-admin account", async () => {
    await expect(
      getMemberLegajoService(db, {
        adminUid: "member-user",
        memberId: "member-1",
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");
  });
});
