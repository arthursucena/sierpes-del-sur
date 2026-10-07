import {describe, expect, it} from "vitest";

import {
  defaultMemberProfileVisibility,
  normalizeMemberProfile,
} from "../../src/memberProfiles/memberProfile";

describe("memberProfile", () => {
  it("keeps social profile data separate from institutional identity", () => {
    const profile = normalizeMemberProfile({
      publicName: "  Arthur  ",
      bio: "  Juego rol desde hace años.  ",
      favoriteSystems: [
        "Dungeons & Dragons",
        "Call of Cthulhu",
        "Dungeons & Dragons",
      ],
      visibility: defaultMemberProfileVisibility,
    });

    expect(profile).toEqual({
      publicName: "Arthur",
      bio: "Juego rol desde hace años.",
      favoriteSystems: [
        "Dungeons & Dragons",
        "Call of Cthulhu",
      ],
      visibility: defaultMemberProfileVisibility,
    });

    expect(profile).not.toHaveProperty("email");
    expect(profile).not.toHaveProperty("status");
    expect(profile).not.toHaveProperty("joinedAt");
  });

  it("starts sensitive institutional and activity data private", () => {
    expect(defaultMemberProfileVisibility).toEqual({
      profile: "members",
      email: "private",
      memberStatus: "private",
      joinedAt: "private",
      activity: "private",
      eventParticipations: "private",
      weeklyTableAttendances: "private",
    });
  });

  it("rejects invalid visibility values", () => {
    expect(() =>
      normalizeMemberProfile({
        publicName: "Arthur",
        bio: "",
        favoriteSystems: [],
        visibility: {
          ...defaultMemberProfileVisibility,
          email: "public",
        },
      }),
    ).toThrow("INVALID_EMAIL_VISIBILITY");
  });

  it("rejects social fields beyond their domain limits", () => {
    expect(() =>
      normalizeMemberProfile({
        publicName: "a".repeat(81),
        bio: "",
        favoriteSystems: [],
        visibility: defaultMemberProfileVisibility,
      }),
    ).toThrow("INVALID_PUBLIC_NAME");

    expect(() =>
      normalizeMemberProfile({
        publicName: "",
        bio: "a".repeat(1001),
        favoriteSystems: [],
        visibility: defaultMemberProfileVisibility,
      }),
    ).toThrow("INVALID_BIO");

    expect(() =>
      normalizeMemberProfile({
        publicName: "",
        bio: "",
        favoriteSystems: Array.from(
          {length: 21},
          (_, index) => `System ${index}`,
        ),
        visibility: defaultMemberProfileVisibility,
      }),
    ).toThrow("INVALID_FAVORITE_SYSTEMS");
  });

  it("rejects unknown top-level profile fields", () => {
    expect(() =>
      normalizeMemberProfile({
        publicName: "Arthur",
        bio: "",
        favoriteSystems: [],
        visibility: defaultMemberProfileVisibility,
        email: "otro@example.com",
      }),
    ).toThrow("INVALID_MEMBER_PROFILE");
  });

  it("rejects unknown visibility fields", () => {
    expect(() =>
      normalizeMemberProfile({
        publicName: "Arthur",
        bio: "",
        favoriteSystems: [],
        visibility: {
          ...defaultMemberProfileVisibility,
          unknownField: "members",
        },
      }),
    ).toThrow("INVALID_MEMBER_PROFILE_VISIBILITY");
  });

  it("rejects malformed favorite systems", () => {
    expect(() =>
      normalizeMemberProfile({
        publicName: "Arthur",
        bio: "",
        favoriteSystems: ["Dungeons & Dragons", ""],
        visibility: defaultMemberProfileVisibility,
      }),
    ).toThrow("INVALID_FAVORITE_SYSTEMS");
  });
});
