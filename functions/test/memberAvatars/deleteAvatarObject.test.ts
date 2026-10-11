import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  file: vi.fn(),
  bucket: vi.fn(),
}));

vi.mock("firebase-admin/storage", () => ({
  getStorage: () => ({bucket: mocks.bucket}),
}));

import {deleteAvatarObject} from
  "../../src/memberAvatars/deleteAvatarObject";

const version = "123e4567-e89b-42d3-a456-426614174000";
const generation = "123456789";

describe("deleteAvatarObject", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    process.env.AVATAR_STORAGE_BUCKET =
      "sierpes-del-sur.firebasestorage.app";
    process.env.FIREBASE_STORAGE_EMULATOR_HOST =
      "127.0.0.1:9199";

    mocks.delete.mockResolvedValue(undefined);
    mocks.file.mockReturnValue({delete: mocks.delete});
    mocks.bucket.mockReturnValue({file: mocks.file});
  });

  it("deletes only the specified object generation", async () => {
    await deleteAvatarObject(
      "test-member-socio", version, generation,
    );

    expect(mocks.file).toHaveBeenCalledExactlyOnceWith(
      `member-avatars/test-member-socio/${version}.webp`,
      {preconditionOpts: {ifGenerationMatch: generation}},
    );
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith({
      ignoreNotFound: true,
    });
  });

  it("rejects invalid member paths", async () => {
    await expect(
      deleteAvatarObject("../other-member", version, generation),
    ).rejects.toThrow("INVALID_AVATAR_PATH");

    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it.each(["", "0", "-1", "invalid", "1.5", "01"])(
    "rejects invalid generation %j",
    async (invalidGeneration) => {
      await expect(
        deleteAvatarObject(
          "test-member-socio", version, invalidGeneration,
        ),
      ).rejects.toThrow("INVALID_AVATAR_OBJECT_GENERATION");

      expect(mocks.file).not.toHaveBeenCalled();
    },
  );

  it("propagates deletion failures", async () => {
    mocks.delete.mockRejectedValue(
      new Error("STORAGE_DELETE_FAILURE"),
    );

    await expect(
      deleteAvatarObject(
        "test-member-socio", version, generation,
      ),
    ).rejects.toThrow("STORAGE_DELETE_FAILURE");
  });

  it("does not suppress generation precondition failures", async () => {
    mocks.delete.mockRejectedValue(
      Object.assign(new Error("Precondition Failed"), {
        code: 412,
      }),
    );

    await expect(
      deleteAvatarObject(
        "test-member-socio", version, generation,
      ),
    ).rejects.toMatchObject({code: 412});
  });
});
