import {describe, expect, it, vi} from "vitest";
import {resolveAvatarMember} from
  "../../src/memberAvatars/resolveAvatarMember";

function fakeDb(role: string, memberId?: string, exists = true) {
  return {
    collection: vi.fn((name: string) => ({
      doc: vi.fn(() => ({
        get: vi.fn(async () => name === "accounts" ?
          {exists: true, get: (field: string) =>
            ({role, memberId})[field as "role" | "memberId"]} :
          {
            exists,
            get: (field: string) =>
              field === "status" ? "active" : undefined,
          }),
      })),
    })),
  };
}

describe("resolveAvatarMember", () => {
  it("resolves the authenticated member", async () => {
    const db = fakeDb("member", "member-1");
    await expect(resolveAvatarMember(db as never, "user-1"))
      .resolves.toBe("member-1");
  });

  it("rejects inactive members", async () => {
    const db = fakeDb("member", "member-1");

    const originalCollection = db.collection;
    db.collection = vi.fn((name: string) => {
      const collection = originalCollection(name);

      if (name !== "members") {
        return collection;
      }

      return {
        doc: vi.fn(() => ({
          get: vi.fn(async () => ({
            exists: true,
            get: (field: string) =>
              field === "status" ? "inactive" : undefined,
          })),
        })),
      };
    }) as typeof db.collection;

    await expect(resolveAvatarMember(db as never, "user-1"))
      .rejects.toThrow("AVATAR_ACCESS_DENIED");
  });

  it("rejects visitors", async () => {
    const db = fakeDb("visitor");
    await expect(resolveAvatarMember(db as never, "visitor-1"))
      .rejects.toThrow("MEMBER_IDENTITY_REQUIRED");
  });

  it("rejects missing members", async () => {
    const db = fakeDb("member", "member-1", false);
    await expect(resolveAvatarMember(db as never, "user-1"))
      .rejects.toThrow("MEMBER_NOT_FOUND");
  });

  it("rejects empty authentication", async () => {
    const db = fakeDb("member", "member-1");
    await expect(resolveAvatarMember(db as never, ""))
      .rejects.toThrow("UNAUTHENTICATED");
    expect(db.collection).not.toHaveBeenCalled();
  });
});
