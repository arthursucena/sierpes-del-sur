import {describe, expect, it} from "vitest";
import {getAvatarStorageConfig} from
  "../../src/memberAvatars/avatarStorageConfig";

const bucket = "sierpes-del-sur.firebasestorage.app";

describe("getAvatarStorageConfig", () => {
  it("rejects a missing bucket", () => {
    expect(() => getAvatarStorageConfig({}))
      .toThrow("AVATAR_BUCKET_NOT_CONFIGURED");
  });

  it("accepts an explicitly configured emulator", () => {
    expect(getAvatarStorageConfig({
      AVATAR_STORAGE_BUCKET: bucket,
      FUNCTIONS_EMULATOR: "true",
      FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
    })).toEqual({bucket});
  });

  it("rejects an emulator without Storage", () => {
    expect(() => getAvatarStorageConfig({
      AVATAR_STORAGE_BUCKET: bucket,
      FUNCTIONS_EMULATOR: "true",
    })).toThrow("STORAGE_EMULATOR_REQUIRED");
  });
});
