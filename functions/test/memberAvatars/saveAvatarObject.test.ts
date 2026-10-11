import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  getMetadata: vi.fn(),
  file: vi.fn(),
  bucket: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("../../src/memberAvatars/avatarUploadStorageClient", () => ({
  createAvatarUploadStorageClient: mocks.createClient,
}));

import {saveAvatarObject} from
  "../../src/memberAvatars/saveAvatarObject";

describe("saveAvatarObject", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    process.env.AVATAR_STORAGE_BUCKET =
      "sierpes-del-sur.firebasestorage.app";
    process.env.FIREBASE_STORAGE_EMULATOR_HOST =
      "127.0.0.1:9399";

    mocks.save.mockResolvedValue(undefined);
    mocks.getMetadata.mockResolvedValue([
      {generation: "123456789"},
    ]);
    mocks.file.mockReturnValue({
      save: mocks.save,
      getMetadata: mocks.getMetadata,
    });
    mocks.bucket.mockReturnValue({file: mocks.file});
    mocks.createClient.mockReturnValue({bucket: mocks.bucket});
  });

  it("saves a private versioned WebP", async () => {
    const image = Buffer.from("processed-webp");
    const result = await saveAvatarObject(
      "test-member-socio",
      image,
    );

    expect(result.objectPath).toMatch(
      /^member-avatars\/test-member-socio\/[a-f0-9-]{36}\.webp$/,
    );
    expect(mocks.createClient).toHaveBeenCalledOnce();
    expect(mocks.bucket).toHaveBeenCalledWith(
      "sierpes-del-sur.firebasestorage.app",
    );
    expect(mocks.save).toHaveBeenCalledWith(
      image,
      expect.objectContaining({
        resumable: false,
        timeout: 30000,
        preconditionOpts: {ifGenerationMatch: 0},
        metadata: expect.objectContaining({
          contentType: "image/webp",
          cacheControl: "private, no-store",
        }),
      }),
    );
  });

  it("uses the provided version without generating another", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";
    const image = Buffer.from("processed-webp");

    const result = await saveAvatarObject(
      "test-member-socio",
      image,
      version,
    );

    const expectedPath =
      `member-avatars/test-member-socio/${version}.webp`;

    expect(result).toEqual({
      objectPath: expectedPath,
      version,
      generation: "123456789",
    });

    expect(mocks.file).toHaveBeenCalledExactlyOnceWith(
      expectedPath,
    );
    expect(mocks.save).toHaveBeenCalledOnce();
  });

  it("rejects invalid Storage generation metadata", async () => {
    mocks.getMetadata.mockResolvedValue([
      {generation: "invalid"},
    ]);

    await expect(saveAvatarObject(
      "test-member-socio",
      Buffer.from("processed-webp"),
    )).rejects.toThrow("INVALID_AVATAR_OBJECT_GENERATION");
  });

  it("propagates Storage failures", async () => {
    mocks.save.mockRejectedValue(new Error("STORAGE_FAILURE"));

    await expect(saveAvatarObject(
      "test-member-socio",
      Buffer.from("processed-webp"),
    )).rejects.toThrow("STORAGE_FAILURE");
  });
});
