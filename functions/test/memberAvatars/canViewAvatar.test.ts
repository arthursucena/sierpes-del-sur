import {describe, expect, it} from "vitest";
import {canViewAvatar} from "../../src/memberAvatars/canViewAvatar";

describe("canViewAvatar", () => {
  it("allows members to view their own private avatar", () => {
    expect(canViewAvatar("member-1", "member-1", "private"))
      .toBe(true);
  });

  it("allows other members when the profile is visible", () => {
    expect(canViewAvatar("member-1", "member-2", "members"))
      .toBe(true);
  });

  it("blocks private avatars from other members", () => {
    expect(canViewAvatar("member-1", "member-2", "private"))
      .toBe(false);
  });

  it("rejects missing member identities", () => {
    expect(canViewAvatar("", "member-2", "members"))
      .toBe(false);
  });
});
