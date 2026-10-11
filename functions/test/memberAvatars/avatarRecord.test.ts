import {describe, expect, it} from "vitest";
import {avatarObjectPath} from
  "../../src/memberAvatars/avatarRecord";

const version = "123e4567-e89b-42d3-a456-426614174000";

describe("avatarObjectPath", () => {
  it("creates a versioned avatar path", () => {
    expect(avatarObjectPath("test-member-socio", version))
      .toBe(`member-avatars/test-member-socio/${version}.webp`);
  });

  it("rejects path traversal in member IDs", () => {
    expect(() => avatarObjectPath("../admin", version))
      .toThrow("INVALID_AVATAR_PATH");
  });

  it("rejects invalid versions", () => {
    expect(() => avatarObjectPath("test-member-socio", "../old"))
      .toThrow("INVALID_AVATAR_PATH");
  });
});
