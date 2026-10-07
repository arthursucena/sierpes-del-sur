import {describe, expect, it, vi} from "vitest";

import {
  listMemberProfilesService,
} from "../../src/memberProfiles/listMemberProfilesService";
import {
  defaultMemberProfileVisibility,
} from "../../src/memberProfiles/memberProfile";

interface FakeDocument {
  id: string;
  data: Record<string, unknown>;
}

/**
 * Builds a fake Firestore document snapshot.
 *
 * @param {FakeDocument | undefined} document Fake document.
 * @return {object} Fake document snapshot.
 */
function snapshot(document: FakeDocument | undefined) {
  return {
    exists: Boolean(document),
    id: document?.id ?? "",
    get: (field: string) => document?.data[field],
    data: () => document?.data,
  };
}

/**
 * Builds a fake Firestore query snapshot.
 *
 * @param {FakeDocument[]} documents Fake documents.
 * @return {object} Fake query snapshot.
 */
function querySnapshot(documents: FakeDocument[]) {
  return {
    docs: documents.map((document) => snapshot(document)),
  };
}

/**
 * Builds the Firestore fake used by directory service tests.
 *
 * @param {object} input Fake Firestore state.
 * @return {object} Firestore fake and query spies.
 */
function buildFirestore(input: {
  account?: FakeDocument;
  callerMember?: FakeDocument;
  activeMembers?: FakeDocument[];
  profiles?: FakeDocument[];
}) {
  const membersWhereGet = vi.fn(async () =>
    querySnapshot(input.activeMembers ?? [])
  );
  const profilesGet = vi.fn(async () =>
    querySnapshot(input.profiles ?? [])
  );

  const collection = vi.fn((name: string) => {
    if (name === "accounts") {
      return {
        doc: () => ({
          get: async () => snapshot(input.account),
        }),
      };
    }

    if (name === "members") {
      return {
        doc: () => ({
          get: async () => snapshot(input.callerMember),
        }),
        where: (
          field: string,
          operator: string,
          value: unknown,
        ) => {
          if (
            field !== "status" ||
            operator !== "==" ||
            value !== "active"
          ) {
            throw new Error("UNEXPECTED_MEMBER_QUERY");
          }

          return {get: membersWhereGet};
        },
      };
    }

    if (name === "memberProfiles") {
      return {get: profilesGet};
    }

    throw new Error(`Unexpected collection: ${name}`);
  });

  return {
    db: {collection} as never,
    membersWhereGet,
    profilesGet,
  };
}

/**
 * Builds a valid stored member profile for service tests.
 *
 * @param {Record<string, unknown>} overrides Profile overrides.
 * @return {Record<string, unknown>} Stored profile data.
 */
function memberProfile(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    publicName: "",
    bio: "",
    favoriteSystems: [],
    visibility: {...defaultMemberProfileVisibility},
    ...overrides,
  };
}

describe("listMemberProfilesService", () => {
  it("rejects a visitor before reading the directory", async () => {
    const {db, membersWhereGet, profilesGet} = buildFirestore({
      account: {
        id: "visitor",
        data: {role: "visitor"},
      },
    });

    await expect(
      listMemberProfilesService(db, {uid: "visitor"}),
    ).rejects.toThrow("MEMBER_IDENTITY_REQUIRED");

    expect(membersWhereGet).not.toHaveBeenCalled();
    expect(profilesGet).not.toHaveBeenCalled();
  });

  it("rejects a caller whose canonical member is missing", async () => {
    const {db, membersWhereGet, profilesGet} = buildFirestore({
      account: {
        id: "user-1",
        data: {role: "member", memberId: "member-1"},
      },
    });

    await expect(
      listMemberProfilesService(db, {uid: "user-1"}),
    ).rejects.toThrow("CALLER_MEMBER_NOT_FOUND");

    expect(membersWhereGet).not.toHaveBeenCalled();
    expect(profilesGet).not.toHaveBeenCalled();
  });

  it("lists active members with visible social profile data", async () => {
    const {db} = buildFirestore({
      account: {
        id: "user-1",
        data: {role: "member", memberId: "member-1"},
      },
      callerMember: {
        id: "member-1",
        data: {displayName: "Caller"},
      },
      activeMembers: [
        {
          id: "member-2",
          data: {
            displayName: "Zeta",
            status: "active",
          },
        },
        {
          id: "member-1",
          data: {
            displayName: "Álvaro",
            status: "active",
          },
        },
      ],
      profiles: [
        {
          id: "member-1",
          data: memberProfile({
            publicName: "Al",
            bio: "Narrador.",
            favoriteSystems: ["D&D 5e"],
          }),
        },
      ],
    });

    await expect(
      listMemberProfilesService(db, {uid: "user-1"}),
    ).resolves.toEqual([
      {
        memberId: "member-1",
        displayName: "Álvaro",
        publicName: "Al",
        bio: "Narrador.",
        favoriteSystems: ["D&D 5e"],
      },
      {
        memberId: "member-2",
        displayName: "Zeta",
        publicName: "",
        bio: "",
        favoriteSystems: [],
      },
    ]);
  });

  it("reduces private profiles to canonical identity", async () => {
    const {db} = buildFirestore({
      account: {
        id: "user-1",
        data: {role: "member", memberId: "member-1"},
      },
      callerMember: {
        id: "member-1",
        data: {displayName: "Caller"},
      },
      activeMembers: [
        {
          id: "member-2",
          data: {
            displayName: "Socio Privado",
            status: "active",
          },
        },
      ],
      profiles: [
        {
          id: "member-2",
          data: memberProfile({
            publicName: "No exponer",
            bio: "No exponer",
            favoriteSystems: ["No exponer"],
            visibility: {
              ...defaultMemberProfileVisibility,
              profile: "private",
            },
          }),
        },
      ],
    });

    await expect(
      listMemberProfilesService(db, {uid: "user-1"}),
    ).resolves.toEqual([
      {
        memberId: "member-2",
        displayName: "Socio Privado",
      },
    ]);
  });

  it("fails closed when an active member profile is malformed", async () => {
    const {db} = buildFirestore({
      account: {
        id: "user-1",
        data: {role: "member", memberId: "member-1"},
      },
      callerMember: {
        id: "member-1",
        data: {displayName: "Caller"},
      },
      activeMembers: [
        {
          id: "member-2",
          data: {
            displayName: "Socio Dos",
            status: "active",
          },
        },
      ],
      profiles: [
        {
          id: "member-2",
          data: {
            publicName: "Malformed",
          },
        },
      ],
    });

    await expect(
      listMemberProfilesService(db, {uid: "user-1"}),
    ).rejects.toThrow("INVALID_MEMBER_PROFILE_DATA");
  });

  it("fails closed when active member identity is malformed", async () => {
    const {db} = buildFirestore({
      account: {
        id: "user-1",
        data: {role: "member", memberId: "member-1"},
      },
      callerMember: {
        id: "member-1",
        data: {displayName: "Caller"},
      },
      activeMembers: [
        {
          id: "member-2",
          data: {
            displayName: "",
            status: "active",
          },
        },
      ],
    });

    await expect(
      listMemberProfilesService(db, {uid: "user-1"}),
    ).rejects.toThrow("INVALID_MEMBER_DATA");
  });
});
