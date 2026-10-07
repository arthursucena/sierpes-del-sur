import {describe, expect, it} from "vitest";

import {
  defaultMemberProfileVisibility,
  type MemberProfile,
} from "../../src/memberProfiles/memberProfile";
import {
  projectVisibleMemberProfile,
} from "../../src/memberProfiles/memberProfileProjection";

const identity = {
  memberId: "member-1",
  displayName: "Arthur Sucena",
  email: "arthur@example.com",
  status: "active" as const,
  joinedAt: "2026-09-30",
};

/**
 * Builds a social profile for projection tests.
 *
 * @param {object} visibility Visibility overrides.
 * @return {MemberProfile} Member profile fixture.
 */
function profileWithVisibility(
  visibility: Partial<MemberProfile["visibility"]> = {},
): MemberProfile {
  return {
    publicName: "Arthur",
    bio: "Juego y dirijo partidas.",
    favoriteSystems: [
      "Dungeons & Dragons",
      "Call of Cthulhu",
    ],
    visibility: {
      ...defaultMemberProfileVisibility,
      ...visibility,
    },
  };
}

describe("projectVisibleMemberProfile", () => {
  it("always exposes only the minimum institutional identity", () => {
    const result = projectVisibleMemberProfile(
      identity,
      profileWithVisibility({
        profile: "private",
        email: "members",
        memberStatus: "members",
        joinedAt: "members",
      }),
    );

    expect(result).toEqual({
      memberId: "member-1",
      displayName: "Arthur Sucena",
    });
  });

  it("exposes social presentation when profile is visible", () => {
    const result = projectVisibleMemberProfile(
      identity,
      profileWithVisibility(),
    );

    expect(result).toEqual({
      memberId: "member-1",
      displayName: "Arthur Sucena",
      publicName: "Arthur",
      bio: "Juego y dirijo partidas.",
      favoriteSystems: [
        "Dungeons & Dragons",
        "Call of Cthulhu",
      ],
    });
  });

  it("includes email only when explicitly visible to members", () => {
    const result = projectVisibleMemberProfile(
      identity,
      profileWithVisibility({
        email: "members",
      }),
    );

    expect(result.email).toBe("arthur@example.com");
  });

  it("includes status only when explicitly visible to members", () => {
    const result = projectVisibleMemberProfile(
      identity,
      profileWithVisibility({
        memberStatus: "members",
      }),
    );

    expect(result.status).toBe("active");
  });

  it("includes joinedAt only when explicitly visible to members", () => {
    const result = projectVisibleMemberProfile(
      identity,
      profileWithVisibility({
        joinedAt: "members",
      }),
    );

    expect(result.joinedAt).toBe("2026-09-30");
  });

  it("omits every private institutional field", () => {
    const result = projectVisibleMemberProfile(
      identity,
      profileWithVisibility(),
    );

    expect(result).not.toHaveProperty("email");
    expect(result).not.toHaveProperty("status");
    expect(result).not.toHaveProperty("joinedAt");
  });
  it("keeps social activity behind the profile master lock", () => {
    const profile = profileWithVisibility({
      profile: "private",
      eventParticipations: "members",
      weeklyTableAttendances: "members",
    });

    const result = projectVisibleMemberProfile(
      identity,
      profile,
      {
        eventParticipations: [
          {
            eventId: "event-1",
            roles: ["player"],
            event: {
              title: "Evento",
              startsAt: "20:00",
              timeZone: "America/Argentina/Cordoba",
            },
          },
        ],
        weeklyTableAttendances: [
          {
            weeklyTableId: "table-1",
            sessionId: "session-1",
            session: {
              localDate: "2026-10-09",
              title: "Mesa",
              system: "Dungeons & Dragons",
              gameMasterName: "DM",
              startsAt: "21:00",
              timeZone: "America/Argentina/Cordoba",
            },
          },
        ],
      },
    );

    expect(result).not.toHaveProperty("eventParticipations");
    expect(result).not.toHaveProperty("weeklyTableAttendances");
  });

  it("exposes event participations independently", () => {
    const profile = profileWithVisibility({
      eventParticipations: "members",
      weeklyTableAttendances: "private",
    });

    const result = projectVisibleMemberProfile(
      identity,
      profile,
      {
        eventParticipations: [
          {
            eventId: "event-1",
            roles: ["player"],
            event: {
              title: "Evento",
              startsAt: "20:00",
              timeZone: "America/Argentina/Cordoba",
            },
          },
        ],
        weeklyTableAttendances: [
          {
            weeklyTableId: "table-1",
            sessionId: "session-1",
            session: {
              localDate: "2026-10-09",
              title: "Mesa",
              system: "Dungeons & Dragons",
              gameMasterName: "DM",
              startsAt: "21:00",
              timeZone: "America/Argentina/Cordoba",
            },
          },
        ],
      },
    );

    expect(result.eventParticipations).toHaveLength(1);
    expect(result).not.toHaveProperty("weeklyTableAttendances");
  });

  it("exposes weekly table attendances independently", () => {
    const profile = profileWithVisibility({
      eventParticipations: "private",
      weeklyTableAttendances: "members",
    });

    const result = projectVisibleMemberProfile(
      identity,
      profile,
      {
        eventParticipations: [
          {
            eventId: "event-1",
            roles: ["player"],
            event: {
              title: "Evento",
              startsAt: "20:00",
              timeZone: "America/Argentina/Cordoba",
            },
          },
        ],
        weeklyTableAttendances: [
          {
            weeklyTableId: "table-1",
            sessionId: "session-1",
            session: {
              localDate: "2026-10-09",
              title: "Mesa",
              system: "Dungeons & Dragons",
              gameMasterName: "DM",
              startsAt: "21:00",
              timeZone: "America/Argentina/Cordoba",
            },
          },
        ],
      },
    );

    expect(result).not.toHaveProperty("eventParticipations");
    expect(result.weeklyTableAttendances).toHaveLength(1);
  });
});
