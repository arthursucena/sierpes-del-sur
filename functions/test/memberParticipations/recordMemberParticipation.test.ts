import {describe, expect, it} from "vitest";

import {
  normalizeMemberParticipation,
} from "../../src/memberParticipations/recordMemberParticipation";

describe("normalizeMemberParticipation", () => {
  it("normalizes identifiers and removes duplicate roles", () => {
    expect(
      normalizeMemberParticipation({
        eventId: "  event-1  ",
        memberId: "  member-1  ",
        roles: ["player", "game-master", "player"],
      }),
    ).toEqual({
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "game-master"],
    });
  });

  it("rejects an empty event id", () => {
    expect(() =>
      normalizeMemberParticipation({
        eventId: "   ",
        memberId: "member-1",
        roles: ["player"],
      }),
    ).toThrow("INVALID_EVENT_ID");
  });

  it("rejects an empty member id", () => {
    expect(() =>
      normalizeMemberParticipation({
        eventId: "event-1",
        memberId: "   ",
        roles: ["player"],
      }),
    ).toThrow("INVALID_MEMBER_ID");
  });

  it("rejects an empty role list", () => {
    expect(() =>
      normalizeMemberParticipation({
        eventId: "event-1",
        memberId: "member-1",
        roles: [],
      }),
    ).toThrow("INVALID_PARTICIPATION_ROLES");
  });
});
