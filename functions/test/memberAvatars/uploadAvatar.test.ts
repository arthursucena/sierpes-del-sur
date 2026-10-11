import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  process: vi.fn(),
  createIntent: vi.fn(),
  save: vi.fn(),
  publish: vi.fn(),
  remove: vi.fn(),
  complete: vi.fn(),
}));

vi.mock("../../src/memberAvatars/processAvatar", () => ({
  processAvatar: mocks.process,
}));
vi.mock("../../src/memberAvatars/saveAvatarObject", () => ({
  saveAvatarObject: mocks.save,
}));
vi.mock("../../src/memberAvatars/createAvatarUploadIntent", () => ({
  createAvatarUploadIntent: mocks.createIntent,
}));
vi.mock("../../src/memberAvatars/publishAvatar", () => ({
  publishAvatar: mocks.publish,
}));
vi.mock("../../src/memberAvatars/deleteAvatarObject", () => ({
  deleteAvatarObject: mocks.remove,
}));

vi.mock("../../src/memberAvatars/completeAvatarDeletionJob", () => ({
  completeAvatarDeletionJob: mocks.complete,
}));

import {uploadAvatar} from "../../src/memberAvatars/uploadAvatar";

describe("uploadAvatar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.process.mockResolvedValue(Buffer.from("webp"));
    mocks.createIntent.mockResolvedValue(undefined);
    mocks.save.mockImplementation(async (
      memberId: string,
      _image: Buffer,
      version: string,
    ) => ({
      version,
      objectPath: `member-avatars/${memberId}/${version}.webp`,
    }));
    mocks.publish.mockResolvedValue({
      previousVersion: null,
      deletionJobId: null,
    });
    mocks.remove.mockResolvedValue(undefined);
    mocks.complete.mockResolvedValue(undefined);
  });

  it("creates the intent before writing to Storage", async () => {
    await uploadAvatar(
      "member-1", Buffer.from("input"), "image/png", null,
    );

    expect(mocks.createIntent).toHaveBeenCalledOnce();

    const [memberId, version] = mocks.createIntent.mock.calls[0];

    expect(memberId).toBe("member-1");
    expect(version).toMatch(/^[a-f0-9-]{36}$/);

    expect(mocks.save).toHaveBeenCalledWith(
      "member-1",
      Buffer.from("webp"),
      version,
    );

    expect(mocks.publish).toHaveBeenCalledWith(
      "member-1",
      {
        objectPath:
          `member-avatars/member-1/${version}.webp`,
        version,
        contentType: "image/webp",
      },
      null,
      version,
    );

    expect(mocks.createIntent.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.save.mock.invocationCallOrder[0]);

    expect(mocks.save.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.publish.mock.invocationCallOrder[0]);
  });

  it("does not write to Storage if intent creation fails", async () => {
    mocks.createIntent.mockRejectedValue(
      new Error("FIRESTORE_UNAVAILABLE"),
    );

    await expect(uploadAvatar(
      "member-1", Buffer.from("input"), "image/png", null,
    )).rejects.toThrow("FIRESTORE_UNAVAILABLE");

    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.publish).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("preserves an uncertain publication for reconciliation", async () => {
    mocks.publish.mockRejectedValue(
      new Error("FIRESTORE_RESPONSE_LOST"),
    );

    await expect(uploadAvatar(
      "member-1", Buffer.from("input"), "image/png", null,
    )).rejects.toThrow("FIRESTORE_RESPONSE_LOST");

    expect(mocks.createIntent).toHaveBeenCalledOnce();
    expect(mocks.save).toHaveBeenCalledOnce();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("publishes a processed avatar", async () => {
    const result = await uploadAvatar(
      "member-1", Buffer.from("input"), "image/png", null,
    );

    const version = mocks.createIntent.mock.calls[0][1];

    expect(result).toEqual({
      version,
      objectPath: `member-avatars/member-1/${version}.webp`,
    });
    expect(mocks.publish).toHaveBeenCalledWith(
      "member-1",
      {...result, contentType: "image/webp"},
      null,
      version,
    );
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("does not delete the previous avatar during upload", async () => {
    const previousVersion = "123e4567-e89b-42d3-a456-426614174001";

    mocks.publish.mockResolvedValue({
      previousVersion,
      deletionJobId: "deletion-job-1",
    });

    const result = await uploadAvatar(
      "member-1", Buffer.from("input"), "image/png", previousVersion,
    );

    expect(result.version).toBe(
      mocks.createIntent.mock.calls[0][1],
    );
    expect(mocks.publish).toHaveBeenCalledOnce();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("leaves deletion processing outside the upload lifecycle", async () => {
    mocks.publish.mockResolvedValue({
      previousVersion: "123e4567-e89b-42d3-a456-426614174001",
      deletionJobId: "deletion-job-1",
    });

    await expect(uploadAvatar(
      "member-1",
      Buffer.from("input"),
      "image/png",
      "123e4567-e89b-42d3-a456-426614174001",
    )).resolves.toHaveProperty("version");

    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("does not save invalid images", async () => {
    mocks.process.mockRejectedValue(new Error("INVALID_AVATAR_IMAGE"));

    await expect(uploadAvatar(
      "member-1", Buffer.from("bad"), "image/png", null,
    )).rejects.toThrow("INVALID_AVATAR_IMAGE");

    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("preserves the new file when publication fails", async () => {
    mocks.publish.mockRejectedValue(new Error("AVATAR_VERSION_CONFLICT"));

    await expect(uploadAvatar(
      "member-1", Buffer.from("input"), "image/png", null,
    )).rejects.toThrow("AVATAR_VERSION_CONFLICT");

    expect(mocks.createIntent).toHaveBeenCalledOnce();
    expect(mocks.save).toHaveBeenCalledOnce();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
