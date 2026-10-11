import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  file: vi.fn(),
  bucket: vi.fn(),
}));

vi.mock("firebase-admin/storage", () => ({
  getStorage: () => ({bucket: mocks.bucket}),
}));

import {deleteAbandonedAvatarObject} from
  "../../src/memberAvatars/deleteAbandonedAvatarObject";

const version = "123e4567-e89b-42d3-a456-426614174000";

describe("deleteAbandonedAvatarObject", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    process.env.AVATAR_STORAGE_BUCKET =
      "sierpes-del-sur-integration-test.firebasestorage.app";
    process.env.FIREBASE_STORAGE_EMULATOR_HOST =
      "127.0.0.1:9399";

    mocks.delete.mockResolvedValue(undefined);
    mocks.file.mockReturnValue({delete: mocks.delete});
    mocks.bucket.mockReturnValue({file: mocks.file});
  });

  it("requires the exact object generation", async () => {
    await deleteAbandonedAvatarObject(
      "test-member-socio", version, "123456789",
    );

    expect(mocks.file).toHaveBeenCalledWith(
      `member-avatars/test-member-socio/${version}.webp`,
      {
        preconditionOpts: {
          ifGenerationMatch: "123456789",
        },
      },
    );

    expect(mocks.delete).toHaveBeenCalledWith({
      ignoreNotFound: true,
    });
  });

  it("rejects invalid generations", async () => {
    await expect(
      deleteAbandonedAvatarObject(
        "test-member-socio", version, "0",
      ),
    ).rejects.toThrow("INVALID_AVATAR_OBJECT_GENERATION");

    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("rejects invalid member paths", async () => {
    await expect(
      deleteAbandonedAvatarObject(
        "../other-member", version, "123456789",
      ),
    ).rejects.toThrow("INVALID_AVATAR_PATH");

    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("propagates Storage failures", async () => {
    mocks.delete.mockRejectedValue(
      new Error("STORAGE_DELETE_FAILURE"),
    );

    await expect(
      deleteAbandonedAvatarObject(
        "test-member-socio", version, "123456789",
      ),
    ).rejects.toThrow("STORAGE_DELETE_FAILURE");
  });
});
