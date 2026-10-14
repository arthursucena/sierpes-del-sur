import {describe, expect, it} from "vitest";

import {
  projectMemberLegajo,
} from "../../src/memberLegajo/projectMemberLegajo";
import type {
  ProjectableMemberActivity,
} from "../../src/memberActivity/memberActivityProjection";

const eventSnapshot = {
  title: "Rosario Juega Rol",
  startsAt: "2026-10-31T10:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Centro Cultural",
};

const tableSnapshot = {
  title: "La última puerta",
  system: "Dungeons & Dragons",
  gameMasterName: "DM original",
  weekday: 5,
  startsAt: "21:00",
  timeZone: "America/Argentina/Cordoba",
  locationName: "Sierpes del Sur",
};

describe("projectMemberLegajo", () => {
  it("projects an event participation instead of exposing technical facts", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "event-recorded",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "event-updated",
        kind: "event-participation",
        action: "roles-updated",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 2,
        roles: ["player", "staff"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities)).toEqual({
      eventParticipations: [
        {
          eventId: "event-1",
          participationId: "event-1__member-1",
          roles: ["player", "staff"],
          subjectSnapshot: eventSnapshot,
        },
      ],
      weeklyTableReservations: [],
      weeklyTableAttendances: [],
    });
  });

  it("does not expose a removed event participation as current legajo history", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "event-recorded",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "event-removed",
        kind: "event-participation",
        action: "removed",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 2,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities)).toEqual({
      eventParticipations: [],
      weeklyTableReservations: [],
      weeklyTableAttendances: [],
    });
  });

  it("starts a new event participation cycle after removal", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "recorded-1",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "removed",
        kind: "event-participation",
        action: "removed",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 2,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "recorded-2",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T12:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 3,
        roles: ["staff"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities).eventParticipations).toEqual([
      {
        eventId: "event-1",
        participationId: "event-1__member-1",
        roles: ["staff"],
        subjectSnapshot: eventSnapshot,
      },
    ]);
  });

  it("projects one weekly table reservation from its transitions", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "requested",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "waitlisted",
        kind: "weekly-table-reservation",
        action: "waitlisted",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T12:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 3,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities)).toEqual({
      eventParticipations: [],
      weeklyTableReservations: [
        {
          weeklyTableId: "table-1",
          reservationId: "reservation-1",
          status: "confirmed",
          subjectSnapshot: tableSnapshot,
        },
      ],
      weeklyTableAttendances: [],
    });
  });

  it("does not expose a cancelled reservation as an active table participation", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "requested",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "cancelled",
        kind: "weekly-table-reservation",
        action: "cancelled",
        occurredAt: "2026-10-01T12:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 3,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities)).toEqual({
      eventParticipations: [],
      weeklyTableReservations: [],
      weeklyTableAttendances: [],
    });
  });

  it("is deterministic even when facts arrive out of order", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T12:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "requested",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities).weeklyTableReservations).toEqual([
      {
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        status: "confirmed",
        subjectSnapshot: tableSnapshot,
      },
    ]);
  });
});

describe("projectMemberLegajo causal ordering", () => {
  it("uses aggregate revision instead of timestamp or activity id", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "aaa-confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "zzz-requested",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(
      projectMemberLegajo(activities).weeklyTableReservations,
    ).toEqual([
      {
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        status: "confirmed",
        subjectSnapshot: tableSnapshot,
      },
    ]);
  });

  it("orders each aggregate independently", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "table-confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "event-updated",
        kind: "event-participation",
        action: "roles-updated",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 2,
        roles: ["staff"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "table-requested",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "event-recorded",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities)).toEqual({
      eventParticipations: [
        {
          eventId: "event-1",
          participationId: "event-1__member-1",
          roles: ["staff"],
          subjectSnapshot: eventSnapshot,
        },
      ],
      weeklyTableReservations: [
        {
          weeklyTableId: "table-1",
          reservationId: "reservation-1",
          status: "confirmed",
          subjectSnapshot: tableSnapshot,
        },
      ],
      weeklyTableAttendances: [],
    });
  });

  it("rejects duplicate aggregate revisions", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "requested",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_AGGREGATE_REVISION_SEQUENCE",
    );
  });

  it("rejects gaps in aggregate revisions", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "recorded",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "updated",
        kind: "event-participation",
        action: "roles-updated",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 3,
        roles: ["staff"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_AGGREGATE_REVISION_SEQUENCE",
    );
  });
});

describe("projectMemberLegajo invariants", () => {
  it("rejects roles-updated without an active recorded participation", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "updated",
        kind: "event-participation",
        action: "roles-updated",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["staff"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_EVENT_PARTICIPATION_TRANSITION",
    );
  });

  it("rejects removal without an active recorded participation", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "removed",
        kind: "event-participation",
        action: "removed",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_EVENT_PARTICIPATION_TRANSITION",
    );
  });

  it("rejects duplicate recorded facts while participation is active", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "recorded-1",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshot,
      },
      {
        activityEventId: "recorded-2",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 2,
        roles: ["staff"],
        subjectSnapshot: eventSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_EVENT_PARTICIPATION_TRANSITION",
    );
  });

  it("rejects weekly table transitions before requested", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "confirmed",
        kind: "weekly-table-reservation",
        action: "confirmed",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "admin-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_WEEKLY_TABLE_TRANSITION",
    );
  });

  it("rejects a duplicate request while the reservation is active", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "requested-1",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "requested-2",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(() => projectMemberLegajo(activities)).toThrow(
      "INVALID_WEEKLY_TABLE_TRANSITION",
    );
  });

  it("allows a new request after cancellation", () => {
    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "requested-1",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "cancelled",
        kind: "weekly-table-reservation",
        action: "cancelled",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 2,
        subjectSnapshot: tableSnapshot,
      },
      {
        activityEventId: "requested-2",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T12:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 3,
        subjectSnapshot: tableSnapshot,
      },
    ];

    expect(projectMemberLegajo(activities).weeklyTableReservations).toEqual([
      {
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        status: "pending",
        subjectSnapshot: tableSnapshot,
      },
    ]);
  });

  it("produces deterministic output regardless of aggregate input order", () => {
    const eventSnapshotA = {
      title: "Evento A",
      startsAt: "2026-10-20T20:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    };

    const eventSnapshotB = {
      title: "Evento B",
      startsAt: "2026-10-21T20:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    };

    const tableSnapshotA = {
      title: "Mesa A",
      system: "Sistema A",
      gameMasterName: "GM A",
      weekday: 3,
      startsAt: "20:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    };

    const tableSnapshotB = {
      title: "Mesa B",
      system: "Sistema B",
      gameMasterName: "GM B",
      weekday: 5,
      startsAt: "21:00",
      timeZone: "America/Argentina/Cordoba",
      locationName: "Sierpes del Sur",
    };

    const activities: ProjectableMemberActivity[] = [
      {
        activityEventId: "event-b",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-02T10:00:00.000Z",
        actorUid: "admin-user",
        eventId: "event-b",
        participationId: "participation-b",
        aggregateRevision: 1,
        roles: ["player"],
        subjectSnapshot: eventSnapshotB,
      },
      {
        activityEventId: "table-b",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-02T11:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-b",
        reservationId: "reservation-b",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshotB,
      },
      {
        activityEventId: "event-a",
        kind: "event-participation",
        action: "recorded",
        occurredAt: "2026-10-01T10:00:00.000Z",
        actorUid: "admin-user",
        eventId: "event-a",
        participationId: "participation-a",
        aggregateRevision: 1,
        roles: ["staff"],
        subjectSnapshot: eventSnapshotA,
      },
      {
        activityEventId: "table-a",
        kind: "weekly-table-reservation",
        action: "requested",
        occurredAt: "2026-10-01T11:00:00.000Z",
        actorUid: "member-user",
        weeklyTableId: "table-a",
        reservationId: "reservation-a",
        aggregateRevision: 1,
        subjectSnapshot: tableSnapshotA,
      },
    ];

    const forward = projectMemberLegajo(activities);
    const reversed = projectMemberLegajo([...activities].reverse());

    expect(forward).toEqual(reversed);
  });
});

describe("projectMemberLegajo weekly table attendance", () => {
  const attendanceSnapshot = {
    localDate: "2026-10-09",
    title: "La última puerta",
    system: "Dungeons & Dragons",
    gameMasterName: "DM original",
    startsAt: "21:00",
    timeZone: "America/Argentina/Cordoba",
    locationName: "Sierpes del Sur",
  };

  function attendanceActivity(
    overrides: Partial<ProjectableMemberActivity> = {},
  ): ProjectableMemberActivity {
    return {
      activityEventId: "attendance-recorded",
      kind: "weekly-table-attendance",
      action: "recorded",
      occurredAt: "2026-10-09T23:00:00.000Z",
      actorUid: "admin-1",
      weeklyTableId: "demo-dnd",
      sessionId: "demo-dnd__2026-10-09",
      aggregateRevision: 1,
      source: "manual",
      subjectSnapshot: attendanceSnapshot,
      ...overrides,
    } as ProjectableMemberActivity;
  }

  it("proyecta una presencia real separada de la reserva", () => {
    const projection = projectMemberLegajo([
      attendanceActivity(),
    ]);

    expect(projection.weeklyTableAttendances).toEqual([
      {
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        source: "manual",
        subjectSnapshot: attendanceSnapshot,
      },
    ]);

    expect(projection.weeklyTableReservations).toEqual([]);
    expect(projection.eventParticipations).toEqual([]);
  });

  it("deja de proyectar una presencia removida", () => {
    const projection = projectMemberLegajo([
      attendanceActivity(),
      attendanceActivity({
        activityEventId: "attendance-removed",
        action: "removed",
        aggregateRevision: 2,
      }),
    ]);

    expect(projection.weeklyTableAttendances).toEqual([]);
  });

  it("permite un nuevo ciclo después de remover la presencia", () => {
    const projection = projectMemberLegajo([
      attendanceActivity(),
      attendanceActivity({
        activityEventId: "attendance-removed",
        action: "removed",
        aggregateRevision: 2,
      }),
      attendanceActivity({
        activityEventId: "attendance-recorded-again",
        action: "recorded",
        aggregateRevision: 3,
        source: "rfid",
      }),
    ]);

    expect(projection.weeklyTableAttendances).toEqual([
      {
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        source: "rfid",
        subjectSnapshot: attendanceSnapshot,
      },
    ]);
  });

  it("rechaza remover una presencia inexistente", () => {
    expect(() =>
      projectMemberLegajo([
        attendanceActivity({
          action: "removed",
        }),
      ]),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_TRANSITION");
  });

  it("rechaza registrar dos veces una presencia activa", () => {
    expect(() =>
      projectMemberLegajo([
        attendanceActivity(),
        attendanceActivity({
          activityEventId: "attendance-recorded-again",
          aggregateRevision: 2,
        }),
      ]),
    ).toThrow("INVALID_WEEKLY_TABLE_ATTENDANCE_TRANSITION");
  });

  it("rechaza huecos en la revisión causal de presencia", () => {
    expect(() =>
      projectMemberLegajo([
        attendanceActivity(),
        attendanceActivity({
          activityEventId: "attendance-removed",
          action: "removed",
          aggregateRevision: 3,
        }),
      ]),
    ).toThrow("INVALID_AGGREGATE_REVISION_SEQUENCE");
  });

  it("mantiene independientes presencia y reserva", () => {
    const reservation: ProjectableMemberActivity = {
      activityEventId: "reservation-requested",
      kind: "weekly-table-reservation",
      action: "requested",
      occurredAt: "2026-10-01T10:00:00.000Z",
      actorUid: "member-user",
      weeklyTableId: "demo-dnd",
      reservationId: "reservation-1",
      aggregateRevision: 1,
      subjectSnapshot: tableSnapshot,
    };

    const projection = projectMemberLegajo([
      reservation,
      attendanceActivity(),
    ]);

    expect(projection.weeklyTableReservations).toHaveLength(1);
    expect(projection.weeklyTableAttendances).toHaveLength(1);
  });
});
