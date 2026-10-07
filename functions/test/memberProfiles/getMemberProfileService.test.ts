import {describe, expect, it, vi} from "vitest";

import {defaultMemberProfileVisibility} from
  "../../src/memberProfiles/memberProfile";
import {getMemberProfileService} from
  "../../src/memberProfiles/getMemberProfileService";

interface FakeDocument {
  exists: boolean;
  data?: Record<string, unknown>;
}

/**
 * Builds the Firestore subset required by profile-read tests.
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

/**
 * Builds the canonical documents required for a profile read.
 *
 * @return {Record<string, FakeDocument>} Canonical fixtures.
 */
function canonicalDocuments(): Record<string, FakeDocument> {
  return {
    "accounts/caller-user": {
      exists: true,
      data: {
        role: "member",
        memberId: "caller-member",
      },
    },
    "members/caller-member": {
      exists: true,
      data: {
        displayName: "Caller",
        email: "caller@example.com",
        status: "active",
        joinedAt: "2026-01-01",
      },
    },
    "members/target-member": {
      exists: true,
      data: {
        displayName: "Target Member",
        email: "target@example.com",
        status: "active",
        joinedAt: "2026-02-01",
      },
    },
  };
}

describe("getMemberProfileService", () => {
  it("returns default visible profile without creating data", async () => {
    const db = buildFirestore(canonicalDocuments());

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result).toEqual({
      memberId: "target-member",
      displayName: "Target Member",
      publicName: "",
      bio: "",
      favoriteSystems: [],
    });
  });

  it("applies target visibility to institutional fields", async () => {
    const db = buildFirestore({
      ...canonicalDocuments(),
      "memberProfiles/target-member": {
        exists: true,
        data: {
          publicName: "Target",
          bio: "Perfil visible.",
          favoriteSystems: ["Pathfinder"],
          visibility: {
            ...defaultMemberProfileVisibility,
            email: "members",
            joinedAt: "members",
          },
        },
      },
    });

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result).toEqual({
      memberId: "target-member",
      displayName: "Target Member",
      publicName: "Target",
      bio: "Perfil visible.",
      favoriteSystems: ["Pathfinder"],
      email: "target@example.com",
      joinedAt: "2026-02-01",
    });

    expect(result).not.toHaveProperty("status");
  });

  it("returns only minimum identity when profile is private", async () => {
    const db = buildFirestore({
      ...canonicalDocuments(),
      "memberProfiles/target-member": {
        exists: true,
        data: {
          publicName: "Target",
          bio: "No visible.",
          favoriteSystems: ["Pathfinder"],
          visibility: {
            profile: "private",
            email: "members",
            memberStatus: "members",
            joinedAt: "members",
            activity: "private",
            eventParticipations: "private",
            weeklyTableAttendances: "private",
          },
        },
      },
    });

    const result = await getMemberProfileService(
      db as never,
      {
        uid: "caller-user",
        memberId: "target-member",
      },
    );

    expect(result).toEqual({
      memberId: "target-member",
      displayName: "Target Member",
    });
  });

  it("rejects caller accounts without member identity", async () => {
    const db = buildFirestore({
      "accounts/caller-user": {
        exists: true,
        data: {
          role: "visitor",
        },
      },
    });

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("MEMBER_IDENTITY_NOT_FOUND");
  });

  it("rejects an orphaned caller member identity", async () => {
    const db = buildFirestore({
      "accounts/caller-user": {
        exists: true,
        data: {
          role: "member",
          memberId: "missing-caller",
        },
      },
      "members/target-member": {
        exists: true,
      },
    });

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("CALLER_MEMBER_NOT_FOUND");
  });

  it("rejects a missing target member", async () => {
    const documents = canonicalDocuments();
    delete documents["members/target-member"];

    const db = buildFirestore(documents);

    await expect(
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("fails closed when the stored social profile is malformed", async () => {
    const db = buildFirestore({
      ...canonicalDocuments(),
      "memberProfiles/target-member": {
        exists: true,
        data: {
          publicName: "Target",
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
      getMemberProfileService(
        db as never,
        {
          uid: "caller-user",
          memberId: "target-member",
        },
      ),
    ).rejects.toThrow("INVALID_MEMBER_PROFILE_DATA");
  });
});
