import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  read: vi.fn(),
}));

vi.mock("../../src/memberAvatars/authorizeAvatarRead", () => ({
  authorizeAvatarRead: mocks.authorize,
}));

vi.mock("../../src/memberAvatars/readAvatarObject", () => ({
  readAvatarObject: mocks.read,
}));

import {getMemberAvatarService} from
  "../../src/memberAvatars/getMemberAvatarService";

function fakeDb(record?: Record<string, unknown>) {
  return {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn(async () => ({
          exists: record !== undefined,
          get: (key: string) => record?.[key],
        })),
      })),
    })),
  };
}

const validRecord = {
  version: "12345678-1234-1234-1234-123456789abc",
  objectPath:
    "member-avatars/member-1/12345678-1234-1234-1234-123456789abc.webp",
  contentType: "image/webp",
};

describe("getMemberAvatarService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authorize.mockResolvedValue(undefined);
    mocks.read.mockResolvedValue(Buffer.from("webp-image"));
  });

  it("returns the private image as base64", async () => {
    const db = fakeDb(validRecord);

    const result = await getMemberAvatarService(db as never, {
      uid: "user-1",
      memberId: "member-1",
    });

    expect(result).toEqual({
      contentType: "image/webp",
      base64: Buffer.from("webp-image").toString("base64"),
      version: validRecord.version,
    });

    expect(mocks.read).toHaveBeenCalledWith(
      "member-1",
      validRecord.version,
      validRecord.objectPath,
    );
  });

  it("returns null when no avatar exists", async () => {
    const db = fakeDb();

    await expect(getMemberAvatarService(db as never, {
      uid: "user-1",
      memberId: "member-1",
    })).resolves.toBeNull();

    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("never reads Storage when authorization fails", async () => {
    const db = fakeDb(validRecord);
    mocks.authorize.mockRejectedValue(
      new Error("AVATAR_ACCESS_DENIED"),
    );

    await expect(getMemberAvatarService(db as never, {
      uid: "user-2",
      memberId: "member-1",
    })).rejects.toThrow("AVATAR_ACCESS_DENIED");

    expect(db.collection).not.toHaveBeenCalled();
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("rejects an invalid avatar record", async () => {
    const db = fakeDb({
      ...validRecord,
      contentType: "image/png",
    });

    await expect(getMemberAvatarService(db as never, {
      uid: "user-1",
      memberId: "member-1",
    })).rejects.toThrow("INVALID_AVATAR_RECORD");

    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("propagates a Storage read failure", async () => {
    const db = fakeDb(validRecord);
    mocks.read.mockRejectedValue(
      new Error("STORAGE_READ_FAILED"),
    );

    await expect(getMemberAvatarService(db as never, {
      uid: "user-1",
      memberId: "member-1",
    })).rejects.toThrow("STORAGE_READ_FAILED");
  });
});
