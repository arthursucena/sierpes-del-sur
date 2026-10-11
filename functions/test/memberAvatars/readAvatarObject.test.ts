import {Readable} from "node:stream";
import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  getMetadata: vi.fn(),
  createReadStream: vi.fn(),
  file: vi.fn(),
  bucket: vi.fn(),
}));

vi.mock("firebase-admin/storage", () => ({
  getStorage: () => ({
    bucket: mocks.bucket,
  }),
}));

vi.mock("../../src/memberAvatars/avatarStorageConfig", () => ({
  getAvatarStorageConfig: () => ({
    bucket: "test-bucket",
  }),
}));

import {readAvatarObject} from
  "../../src/memberAvatars/readAvatarObject";

const memberId = "member-1";
const version = "12345678-1234-1234-1234-123456789abc";
const objectPath = `member-avatars/${memberId}/${version}.webp`;

function streamOf(bytes: Buffer): Readable {
  return Readable.from([bytes]);
}

describe("readAvatarObject", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.bucket.mockReturnValue({file: mocks.file});
    mocks.file.mockReturnValue({
      getMetadata: mocks.getMetadata,
      createReadStream: mocks.createReadStream,
    });

    mocks.getMetadata.mockResolvedValue([{
      size: "10",
      contentType: "image/webp",
      generation: "123456789",
    }]);

    mocks.createReadStream.mockImplementation(() =>
      streamOf(Buffer.alloc(10)),
    );
  });

  it("reads a valid avatar from a pinned generation", async () => {
    const result = await readAvatarObject(
      memberId, version, objectPath,
    );

    expect(result).toHaveLength(10);
    expect(mocks.file).toHaveBeenCalledWith(
      objectPath,
      {generation: "123456789"},
    );
    expect(mocks.createReadStream).toHaveBeenCalledWith({
      validation: "crc32c",
    });
  });

  it("rejects an unexpected object path", async () => {
    await expect(readAvatarObject(
      memberId, version, "member-avatars/other/file.webp",
    )).rejects.toThrow("INVALID_AVATAR_RECORD");

    expect(mocks.bucket).not.toHaveBeenCalled();
  });

  it("rejects oversized metadata before streaming", async () => {
    mocks.getMetadata.mockResolvedValue([{
      size: String(6 * 1024 * 1024),
      contentType: "image/webp",
      generation: "123456789",
    }]);

    await expect(readAvatarObject(
      memberId, version, objectPath,
    )).rejects.toThrow("INVALID_AVATAR_OBJECT");

    expect(mocks.createReadStream).not.toHaveBeenCalled();
  });

  it("rejects an invalid content type", async () => {
    mocks.getMetadata.mockResolvedValue([{
      size: "10",
      contentType: "image/png",
      generation: "123456789",
    }]);

    await expect(readAvatarObject(
      memberId, version, objectPath,
    )).rejects.toThrow("INVALID_AVATAR_OBJECT");

    expect(mocks.createReadStream).not.toHaveBeenCalled();
  });

  it("rejects missing generation metadata", async () => {
    mocks.getMetadata.mockResolvedValue([{
      size: "10",
      contentType: "image/webp",
    }]);

    await expect(readAvatarObject(
      memberId, version, objectPath,
    )).rejects.toThrow("INVALID_AVATAR_OBJECT");
  });

  it("rejects oversized streaming content", async () => {
    mocks.createReadStream.mockImplementation(() =>
      streamOf(Buffer.alloc(5 * 1024 * 1024 + 1)),
    );

    await expect(readAvatarObject(
      memberId, version, objectPath,
    )).rejects.toThrow("INVALID_AVATAR_SIZE");
  });

  it("rejects truncated streaming content", async () => {
    mocks.createReadStream.mockImplementation(() =>
      streamOf(Buffer.alloc(5)),
    );

    await expect(readAvatarObject(
      memberId, version, objectPath,
    )).rejects.toThrow("INVALID_AVATAR_SIZE");
  });

  it("propagates streaming failures", async () => {
    mocks.createReadStream.mockImplementation(() =>
      Readable.from((async function* () {
        yield await Promise.reject(new Error("STORAGE_STREAM_FAILED"));
      })()),
    );

    await expect(readAvatarObject(
      memberId, version, objectPath,
    )).rejects.toThrow("STORAGE_STREAM_FAILED");
  });
});
