import {describe, expect, it} from "vitest";

import {
  MAX_AVATAR_BYTES,
  validateAvatar,
} from "../../src/memberAvatars/validateAvatar";

describe("validateAvatar", () => {
  it("accepts matching JPEG signatures", () => {
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    expect(validateAvatar(bytes, "image/jpeg")).toBe("image/jpeg");
  });

  it("rejects mismatched MIME types", () => {
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    expect(() => validateAvatar(bytes, "image/png"))
      .toThrow("INVALID_AVATAR_FORMAT");
  });

  it("rejects empty files", () => {
    expect(() => validateAvatar(Buffer.alloc(0), "image/png"))
      .toThrow("INVALID_AVATAR_SIZE");
  });

  it("rejects oversized files", () => {
    const bytes = Buffer.alloc(MAX_AVATAR_BYTES + 1);
    expect(() => validateAvatar(bytes, "image/png"))
      .toThrow("INVALID_AVATAR_SIZE");
  });
});
