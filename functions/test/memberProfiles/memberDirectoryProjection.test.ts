import {describe, expect, it} from "vitest";

import {
  projectMemberDirectoryEntry,
} from "../../src/memberProfiles/memberDirectoryProjection";
import {
  defaultMemberProfileVisibility,
  type MemberProfile,
} from "../../src/memberProfiles/memberProfile";

/**
 * Builds a valid member profile for projection tests.
 *
 * @param {Partial<MemberProfile>} overrides Profile overrides.
 * @return {MemberProfile} Complete test profile.
 */
function buildProfile(
  overrides: Partial<MemberProfile> = {},
): MemberProfile {
  return {
    publicName: "La Serpiente",
    bio: "Narrador y jugador.",
    favoriteSystems: ["D&D 5e", "Call of Cthulhu"],
    visibility: {...defaultMemberProfileVisibility},
    ...overrides,
  };
}

describe("projectMemberDirectoryEntry", () => {
  it("projects the social identity of a visible member", () => {
    expect(
      projectMemberDirectoryEntry(
        "member-1",
        "Socio Uno",
        buildProfile(),
      ),
    ).toEqual({
      memberId: "member-1",
      displayName: "Socio Uno",
      publicName: "La Serpiente",
      bio: "Narrador y jugador.",
      favoriteSystems: ["D&D 5e", "Call of Cthulhu"],
    });
  });

  it("reduces a private profile to canonical identity", () => {
    const profile = buildProfile({
      visibility: {
        ...defaultMemberProfileVisibility,
        profile: "private",
      },
    });

    expect(
      projectMemberDirectoryEntry(
        "member-1",
        "Socio Uno",
        profile,
      ),
    ).toEqual({
      memberId: "member-1",
      displayName: "Socio Uno",
    });
  });

  it("does not expose independently visible profile categories", () => {
    const profile = buildProfile({
      visibility: {
        ...defaultMemberProfileVisibility,
        email: "members",
        memberStatus: "members",
        joinedAt: "members",
        activity: "members",
        eventParticipations: "members",
        weeklyTableAttendances: "members",
      },
    });

    expect(
      projectMemberDirectoryEntry(
        "member-1",
        "Socio Uno",
        profile,
      ),
    ).toEqual({
      memberId: "member-1",
      displayName: "Socio Uno",
      publicName: "La Serpiente",
      bio: "Narrador y jugador.",
      favoriteSystems: ["D&D 5e", "Call of Cthulhu"],
    });
  });

  it("copies favorite systems instead of exposing the source array", () => {
    const profile = buildProfile();
    const result = projectMemberDirectoryEntry(
      "member-1",
      "Socio Uno",
      profile,
    );

    expect(result.favoriteSystems).not.toBe(profile.favoriteSystems);
    expect(result.favoriteSystems).toEqual(profile.favoriteSystems);
  });
});
