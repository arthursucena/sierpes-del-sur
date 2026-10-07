import {describe, expect, it, vi} from "vitest";

import {getMyMemberProfileService} from
  "../../src/memberProfiles/getMyMemberProfileService";
import {defaultMemberProfileVisibility} from
  "../../src/memberProfiles/memberProfile";

interface FakeDocument {
  exists: boolean;
  data?: Record<string, unknown>;
}

/**
 * Builds the Firestore subset required by these service tests.
 *
 * @param {Record<string, FakeDocument>} documents Fake documents by path.
 * @return {object} Firestore test double.
 */
function buildFirestore(documents: Record<string, FakeDocument>) {
  const getDocument = (path: string) => {
    const document = documents[path];

    return {
      exists: document?.exists ?? false,
      get: (field: string) => document?.data?.[field],
      data: () => document?.data,
    };
  };

  return {
    collection: vi.fn((collectionName: string) => ({
      doc: vi.fn((documentId: string) => ({
        get: vi.fn(async () =>
          getDocument(`${collectionName}/${documentId}`)),
      })),
    })),
  };
}

describe("getMyMemberProfileService", () => {
  it("returns an in-memory default when no profile exists", async () => {
    const db = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "member",
          memberId: "member-1",
        },
      },
      "members/member-1": {
        exists: true,
        data: {
          displayName: "Arthur",
        },
      },
    });

    const result = await getMyMemberProfileService(
      db as never,
      {uid: "user-1"},
    );

    expect(result).toEqual({
      memberId: "member-1",
      profile: {
        publicName: "",
        bio: "",
        favoriteSystems: [],
        visibility: defaultMemberProfileVisibility,
      },
    });
  });

  it("returns and normalizes an existing social profile", async () => {
    const db = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "member",
          memberId: "member-1",
        },
      },
      "members/member-1": {
        exists: true,
      },
      "memberProfiles/member-1": {
        exists: true,
        data: {
          publicName: "  Arthur  ",
          bio: "  Game Master  ",
          favoriteSystems: ["D&D", "D&D", "Call of Cthulhu"],
          visibility: defaultMemberProfileVisibility,
        },
      },
    });

    const result = await getMyMemberProfileService(
      db as never,
      {uid: "user-1"},
    );

    expect(result.profile.publicName).toBe("Arthur");
    expect(result.profile.bio).toBe("Game Master");
    expect(result.profile.favoriteSystems).toEqual([
      "D&D",
      "Call of Cthulhu",
    ]);
  });

  it("rejects an account without member identity", async () => {
    const db = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "visitor",
        },
      },
    });

    await expect(
      getMyMemberProfileService(db as never, {uid: "user-1"}),
    ).rejects.toThrow("MEMBER_IDENTITY_REQUIRED");
  });

  it("rejects a missing canonical member", async () => {
    const db = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "member",
          memberId: "member-1",
        },
      },
    });

    await expect(
      getMyMemberProfileService(db as never, {uid: "user-1"}),
    ).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("rejects malformed stored profile data", async () => {
    const db = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "member",
          memberId: "member-1",
        },
      },
      "members/member-1": {
        exists: true,
      },
      "memberProfiles/member-1": {
        exists: true,
        data: {
          publicName: "Arthur",
          bio: "",
          favoriteSystems: [],
          visibility: {
            ...defaultMemberProfileVisibility,
            email: "public",
          },
        },
      },
    });

    await expect(
      getMyMemberProfileService(db as never, {uid: "user-1"}),
    ).rejects.toThrow("INVALID_MEMBER_PROFILE_DATA");
  });
});
