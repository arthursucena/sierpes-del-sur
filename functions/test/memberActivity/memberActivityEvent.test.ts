import {describe, expect, it} from "vitest";

import {
  buildEventParticipationActivityEvent,
  buildWeeklyTableActivityEvent,
} from "../../src/memberActivity/memberActivityEvent";

describe("memberActivityEvent", () => {
  it("builds a normalized weekly table activity event", () => {
    expect(
      buildWeeklyTableActivityEvent({
        kind: "weekly-table-reservation",
        action: "confirmed",
        memberId: " member-1 ",
        weeklyTableId: " table-1 ",
        reservationId: " reservation-1 ",
        aggregateRevision: 1,
        actorUid: " admin-1 ",
        subjectSnapshot: {
          title: " La última puerta ",
          system: " Dungeons & Dragons ",
          gameMasterName: " DM de prueba ",
          weekday: 5,
          startsAt: "21:00",
          timeZone: " America/Argentina/Cordoba ",
          locationName: " Sierpes del Sur ",
        },
      }),
    ).toEqual({
      kind: "weekly-table-reservation",
      action: "confirmed",
      memberId: "member-1",
      weeklyTableId: "table-1",
      reservationId: "reservation-1",
      aggregateRevision: 1,
      actorUid: "admin-1",
      subjectSnapshot: {
        title: "La última puerta",
        system: "Dungeons & Dragons",
        gameMasterName: "DM de prueba",
        weekday: 5,
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: "Sierpes del Sur",
      },
    });
  });

  it("omits an empty optional weekly table location", () => {
    const event = buildWeeklyTableActivityEvent({
      kind: "weekly-table-reservation",
      action: "requested",
      memberId: "member-1",
      weeklyTableId: "table-1",
      reservationId: "reservation-1",
        aggregateRevision: 1,
      actorUid: "member-1",
      subjectSnapshot: {
        title: "Mesa de prueba",
        system: "Sistema de prueba",
        gameMasterName: "GM de prueba",
        weekday: 3,
        startsAt: "20:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: "   ",
      },
    });

    expect(event.subjectSnapshot).toEqual({
      title: "Mesa de prueba",
      system: "Sistema de prueba",
      gameMasterName: "GM de prueba",
      weekday: 3,
      startsAt: "20:00",
      timeZone: "America/Argentina/Cordoba",
    });
  });

  it("rejects an incomplete weekly table activity event", () => {
    expect(() =>
      buildWeeklyTableActivityEvent({
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: " ",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "member-1",
        subjectSnapshot: {
          title: "Mesa de prueba",
          system: "Sistema de prueba",
          gameMasterName: "GM de prueba",
          weekday: 3,
          startsAt: "20:00",
          timeZone: "America/Argentina/Cordoba",
        },
      }),
    ).toThrow("INVALID_MEMBER_ID");
  });

  it("rejects an invalid weekly table subject snapshot", () => {
    expect(() =>
      buildWeeklyTableActivityEvent({
        kind: "weekly-table-reservation",
        action: "requested",
        memberId: "member-1",
        weeklyTableId: "table-1",
        reservationId: "reservation-1",
        aggregateRevision: 1,
        actorUid: "member-1",
        subjectSnapshot: {
          title: " ",
          system: "Sistema de prueba",
          gameMasterName: "GM de prueba",
          weekday: 3,
          startsAt: "20:00",
          timeZone: "America/Argentina/Cordoba",
        },
      }),
    ).toThrow("INVALID_WEEKLY_TABLE_SNAPSHOT");
  });

  it("builds a normalized event participation activity event", () => {
    expect(
      buildEventParticipationActivityEvent({
        kind: "event-participation",
        action: "roles-updated",
        memberId: " member-1 ",
        eventId: " event-1 ",
        participationId: " event-1__member-1 ",
        aggregateRevision: 1,
        roles: ["player", "staff", "player"],
        actorUid: " admin-1 ",
        subjectSnapshot: {
          title: " Rosario Juega Rol ",
          startsAt: "2026-10-31T10:00",
          timeZone: " America/Argentina/Cordoba ",
          locationName: " Sierpes del Sur ",
        },
      }),
    ).toEqual({
      kind: "event-participation",
      action: "roles-updated",
      memberId: "member-1",
      eventId: "event-1",
      participationId: "event-1__member-1",
      aggregateRevision: 1,
      roles: ["player", "staff"],
      actorUid: "admin-1",
      subjectSnapshot: {
        title: "Rosario Juega Rol",
        startsAt: "2026-10-31T10:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: "Sierpes del Sur",
      },
    });
  });

  it("omits an empty optional event location", () => {
    const event = buildEventParticipationActivityEvent({
      kind: "event-participation",
      action: "recorded",
      memberId: "member-1",
      eventId: "event-1",
      participationId: "event-1__member-1",
        aggregateRevision: 1,
      roles: ["player"],
      actorUid: "admin-1",
      subjectSnapshot: {
        title: "Evento de prueba",
        startsAt: "2026-10-31T10:00",
        timeZone: "America/Argentina/Cordoba",
        locationName: " ",
      },
    });

    expect(event.subjectSnapshot).toEqual({
      title: "Evento de prueba",
      startsAt: "2026-10-31T10:00",
      timeZone: "America/Argentina/Cordoba",
    });
  });

  it("rejects an event participation activity without roles", () => {
    expect(() =>
      buildEventParticipationActivityEvent({
        kind: "event-participation",
        action: "recorded",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: [],
        actorUid: "admin-1",
        subjectSnapshot: {
          title: "Evento de prueba",
          startsAt: "2026-10-31T10:00",
          timeZone: "America/Argentina/Cordoba",
        },
      }),
    ).toThrow("INVALID_ROLES");
  });

  it("rejects an invalid event subject snapshot", () => {
    expect(() =>
      buildEventParticipationActivityEvent({
        kind: "event-participation",
        action: "recorded",
        memberId: "member-1",
        eventId: "event-1",
        participationId: "event-1__member-1",
        aggregateRevision: 1,
        roles: ["player"],
        actorUid: "admin-1",
        subjectSnapshot: {
          title: "Evento de prueba",
          startsAt: " ",
          timeZone: "America/Argentina/Cordoba",
        },
      }),
    ).toThrow("INVALID_EVENT_SNAPSHOT");
  });
});

describe("aggregate revision", () => {
  it("preserves the weekly table aggregate revision", () => {
    const event = buildWeeklyTableActivityEvent({
      kind: "weekly-table-reservation",
      action: "requested",
      memberId: "member-1",
      weeklyTableId: "table-1",
      reservationId: "reservation-1",
      aggregateRevision: 3,
      actorUid: "member-user",
      subjectSnapshot: {
        title: "Mesa histórica",
        system: "Sistema",
        gameMasterName: "GM",
        weekday: 5,
        startsAt: "21:00",
        timeZone: "America/Argentina/Cordoba",
      },
    });

    expect(event.aggregateRevision).toBe(3);
  });

  it("preserves the event participation aggregate revision", () => {
    const event = buildEventParticipationActivityEvent({
      kind: "event-participation",
      action: "recorded",
      memberId: "member-1",
      eventId: "event-1",
      participationId: "event-1__member-1",
      aggregateRevision: 4,
      roles: ["player"],
      actorUid: "admin-1",
      subjectSnapshot: {
        title: "Evento histórico",
        startsAt: "2026-10-31T20:00",
        timeZone: "America/Argentina/Cordoba",
      },
    });

    expect(event.aggregateRevision).toBe(4);
  });
});
