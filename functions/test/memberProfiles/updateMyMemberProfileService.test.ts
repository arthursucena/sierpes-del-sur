import {describe, expect, it, vi} from "vitest";

import {defaultMemberProfileVisibility} from
  "../../src/memberProfiles/memberProfile";
import {updateMyMemberProfileService} from
  "../../src/memberProfiles/updateMyMemberProfileService";

interface FakeDocument {
  exists: boolean;
  data?: Record<string, unknown>;
}

/**
 * Builds the Firestore subset required by these service tests.
 *
 * @param {Record<string, FakeDocument>} documents Fake documents by path.
 * @return {object} Firestore test double and write spy.
 */
function buildFirestore(documents: Record<string, FakeDocument>) {
  const set = vi.fn(async () => undefined);

  const getDocument = (path: string) => {
    const document = documents[path];

    return {
      exists: document?.exists ?? false,
      get: (field: string) => document?.data?.[field],
      data: () => document?.data,
    };
  };

  return {
    db: {
      collection: vi.fn((collectionName: string) => ({
        doc: vi.fn((documentId: string) => ({
          get: vi.fn(async () =>
            getDocument(`${collectionName}/${documentId}`)),
          set,
        })),
      })),
    },
    set,
  };
}

/**
 * Builds a valid member profile input for service tests.
 *
 * @return {object} Valid raw member profile.
 */
function validProfile() {
  return {
    publicName: "  Arthur  ",
    bio: "  Juego y dirijo partidas.  ",
    favoriteSystems: [
      "Dungeons & Dragons",
      "Call of Cthulhu",
      "Dungeons & Dragons",
    ],
    visibility: defaultMemberProfileVisibility,
  };
}

describe("updateMyMemberProfileService", () => {
  it("writes only the authenticated member canonical profile", async () => {
    const {db, set} = buildFirestore({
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
    });

    const result = await updateMyMemberProfileService(
      db as never,
      {
        uid: "user-1",
        profile: validProfile(),
      },
    );

    expect(result).toEqual({
      memberId: "member-1",
      profile: {
        publicName: "Arthur",
        bio: "Juego y dirijo partidas.",
        favoriteSystems: [
          "Dungeons & Dragons",
          "Call of Cthulhu",
        ],
        visibility: defaultMemberProfileVisibility,
      },
    });

    expect(set).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith(result.profile, {merge: true});
  });

  it("rejects invalid profile before any Firestore access", async () => {
    const {db, set} = buildFirestore({});

    await expect(
      updateMyMemberProfileService(
        db as never,
        {
          uid: "user-1",
          profile: {
            ...validProfile(),
            visibility: {
              ...defaultMemberProfileVisibility,
              email: "public",
            },
          },
        },
      ),
    ).rejects.toThrow("INVALID_MEMBER_PROFILE");

    expect(db.collection).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("rejects an account without member identity", async () => {
    const {db, set} = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "visitor",
        },
      },
    });

    await expect(
      updateMyMemberProfileService(
        db as never,
        {
          uid: "user-1",
          profile: validProfile(),
        },
      ),
    ).rejects.toThrow("MEMBER_IDENTITY_REQUIRED");

    expect(set).not.toHaveBeenCalled();
  });

  it("rejects a missing canonical member", async () => {
    const {db, set} = buildFirestore({
      "accounts/user-1": {
        exists: true,
        data: {
          role: "member",
          memberId: "member-1",
        },
      },
    });

    await expect(
      updateMyMemberProfileService(
        db as never,
        {
          uid: "user-1",
          profile: validProfile(),
        },
      ),
    ).rejects.toThrow("MEMBER_NOT_FOUND");

    expect(set).not.toHaveBeenCalled();
  });

  it("rejects institutional fields from caller input", async () => {
    const {db, set} = buildFirestore({});

    await expect(
      updateMyMemberProfileService(
        db as never,
        {
          uid: "user-1",
          profile: {
            ...validProfile(),
            email: "otro@example.com",
            status: "inactive",
            joinedAt: "1999-01-01",
          },
        },
      ),
    ).rejects.toThrow("INVALID_MEMBER_PROFILE");

    expect(db.collection).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });
});
