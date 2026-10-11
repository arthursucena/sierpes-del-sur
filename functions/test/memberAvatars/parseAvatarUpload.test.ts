import {describe, expect, it} from "vitest";
import {parseAvatarUpload} from
  "../../src/memberAvatars/parseAvatarUpload";

const valid = {
  base64: Buffer.from("sample").toString("base64"),
  mimeType: "image/png",
  expectedVersion: null,
};

describe("parseAvatarUpload", () => {
  it("decodes a valid request", () => {
    const result = parseAvatarUpload(valid);
    expect(result.bytes.toString()).toBe("sample");
    expect(result.expectedVersion).toBeNull();
  });

  it("rejects unexpected fields", () => {
    expect(() => parseAvatarUpload({
      ...valid,
      memberId: "another-member",
    })).toThrow("INVALID_AVATAR_REQUEST");
  });

  it("rejects malformed Base64", () => {
    expect(() => parseAvatarUpload({
      ...valid,
      base64: "Zh==",
    })).toThrow("INVALID_AVATAR_REQUEST");
  });

  it("rejects invalid version values", () => {
    expect(() => parseAvatarUpload({
      ...valid,
      expectedVersion: "../old",
    })).toThrow("INVALID_AVATAR_REQUEST");
  });
});
