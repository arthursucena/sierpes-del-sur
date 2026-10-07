import {describe, expect, it} from "vitest";

import {
  projectMemberSocialActivity,
} from "../../src/memberProfiles/memberSocialActivityProjection";
import {
  type MemberLegajoProjection,
} from "../../src/memberLegajo/projectMemberLegajo";

describe("projectMemberSocialActivity", () => {
  it("projects event participation without operational identifiers", () => {
    const projection: MemberLegajoProjection = {
      eventParticipations: [
        {
          eventId: "event-1",
          participationId: "event-1__member-1",
          roles: ["player"],
          subjectSnapshot: {
            title: "Rosario Juega Rol",
            startsAt: "18:00",
            timeZone: "America/Argentina/Cordoba",
            locationName: "Rosario",
          },
        },
      ],
      weeklyTableReservations: [],
      weeklyTableAttendances: [],
    };

    const result = projectMemberSocialActivity(projection);

    expect(result.eventParticipations).toEqual([
      {
        eventId: "event-1",
        roles: ["player"],
        event: {
          title: "Rosario Juega Rol",
          startsAt: "18:00",
          timeZone: "America/Argentina/Cordoba",
          locationName: "Rosario",
        },
      },
    ]);

    expect(
      result.eventParticipations[0],
    ).not.toHaveProperty("participationId");
  });

  it("projects attendance without recording source", () => {
    const projection: MemberLegajoProjection = {
      eventParticipations: [],
      weeklyTableReservations: [],
      weeklyTableAttendances: [
        {
          weeklyTableId: "demo-dnd",
          sessionId: "demo-dnd__2026-10-09",
          source: "rfid",
          subjectSnapshot: {
            localDate: "2026-10-09",
            title: "La última puerta",
            system: "Dungeons & Dragons",
            gameMasterName: "DM original",
            startsAt: "21:00",
            timeZone: "America/Argentina/Cordoba",
            locationName: "Sierpes del Sur",
          },
        },
      ],
    };

    const result = projectMemberSocialActivity(projection);

    expect(result.weeklyTableAttendances).toEqual([
      {
        weeklyTableId: "demo-dnd",
        sessionId: "demo-dnd__2026-10-09",
        session: {
          localDate: "2026-10-09",
          title: "La última puerta",
          system: "Dungeons & Dragons",
          gameMasterName: "DM original",
          startsAt: "21:00",
          timeZone: "America/Argentina/Cordoba",
          locationName: "Sierpes del Sur",
        },
      },
    ]);

    expect(
      result.weeklyTableAttendances[0],
    ).not.toHaveProperty("source");
  });

  it("does not expose weekly table reservations", () => {
    const projection: MemberLegajoProjection = {
      eventParticipations: [],
      weeklyTableReservations: [
        {
          weeklyTableId: "demo-dnd",
          reservationId: "reservation-1",
          status: "confirmed",
          subjectSnapshot: {
            title: "La última puerta",
            system: "Dungeons & Dragons",
            gameMasterName: "DM original",
            weekday: 5,
            startsAt: "21:00",
            timeZone: "America/Argentina/Cordoba",
          },
        },
      ],
      weeklyTableAttendances: [],
    };

    const result = projectMemberSocialActivity(projection);

    expect(result).toEqual({
      eventParticipations: [],
      weeklyTableAttendances: [],
    });

    expect(result).not.toHaveProperty("weeklyTableReservations");
  });

  it("copies mutable arrays at the social boundary", () => {
    const projection: MemberLegajoProjection = {
      eventParticipations: [
        {
          eventId: "event-1",
          participationId: "participation-1",
          roles: ["player"],
          subjectSnapshot: {
            title: "Evento",
            startsAt: "20:00",
            timeZone: "America/Argentina/Cordoba",
          },
        },
      ],
      weeklyTableReservations: [],
      weeklyTableAttendances: [],
    };

    const result = projectMemberSocialActivity(projection);

    expect(result.eventParticipations[0]?.roles).not.toBe(
      projection.eventParticipations[0]?.roles,
    );
  });
});
