import {describe, expect, it, vi} from "vitest";
import {authorizeAvatarRead} from
  "../../src/memberAvatars/authorizeAvatarRead";

type Visibility = "members" | "private";

function fakeDb(options: {
  callerId?: string;
  targetExists?: boolean;
  targetStatus?: string;
  visibility?: Visibility;
  profileExists?: boolean;
  role?: string;
} = {}) {
  const {
    callerId = "member-1",
    targetExists = true,
    targetStatus = "active",
    visibility = "members",
    profileExists = true,
    role = "member",
  } = options;

  const get = vi.fn(async (
    collection: string,
    id: string,
  ) => {
    if (collection === "accounts") {
      return {
        exists: true,
        get: (field: string) => ({
          role,
          memberId: callerId,
        })[field as "role" | "memberId"],
      };
    }

    if (collection === "members") {
      return {
        exists: id === callerId || targetExists,
        get: (field: string) =>
          field === "status" ? targetStatus : undefined,
      };
    }

    if (collection === "memberProfiles") {
      return {
        exists: profileExists,
        data: () => ({
          publicName: "",
          bio: "",
          favoriteSystems: [],
          visibility: {
            profile: visibility,
            email: "private",
            memberStatus: "private",
            joinedAt: "private",
            activity: "private",
            eventParticipations: "private",
            weeklyTableAttendances: "private",
          },
        }),
      };
    }

    throw new Error("UNEXPECTED_COLLECTION");
  });

  return {
    collection: vi.fn((name: string) => ({
      doc: vi.fn((id: string) => ({
        get: () => get(name, id),
      })),
    })),
    get,
  };
}

describe("authorizeAvatarRead", () => {
  it("allows the owner to read a private avatar", async () => {
    const db = fakeDb({visibility: "private"});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-1",
    )).resolves.toBeUndefined();
  });

  it("allows another member to read a visible avatar", async () => {
    const db = fakeDb({visibility: "members"});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-2",
    )).resolves.toBeUndefined();
  });

  it("denies access to another member's private avatar", async () => {
    const db = fakeDb({visibility: "private"});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-2",
    )).rejects.toThrow("AVATAR_ACCESS_DENIED");
  });

  it("denies access to inactive members' avatars", async () => {
    const db = fakeDb({targetStatus: "inactive"});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-2",
    )).rejects.toThrow("AVATAR_ACCESS_DENIED");
  });

  it("denies an inactive member access to their own avatar", async () => {
    const db = fakeDb({targetStatus: "inactive"});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-1",
    )).rejects.toThrow("AVATAR_ACCESS_DENIED");
  });

  it("rejects invalid target identifiers", async () => {
    const db = fakeDb();

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "../member-2",
    )).rejects.toThrow("INVALID_MEMBER_ID");

    expect(db.collection).not.toHaveBeenCalled();
  });

  it("rejects visitors without a member identity", async () => {
    const db = fakeDb({role: "visitor"});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-2",
    )).rejects.toThrow("MEMBER_IDENTITY_REQUIRED");
  });

  it("rejects nonexistent target members", async () => {
    const db = fakeDb({targetExists: false});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-2",
    )).rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("uses default visibility when the profile is missing", async () => {
    const db = fakeDb({profileExists: false});

    await expect(authorizeAvatarRead(
      db as never,
      "user-1",
      "member-2",
    )).resolves.toBeUndefined();
  });
});
