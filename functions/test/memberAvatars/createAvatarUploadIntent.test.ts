import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
  now: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => ({
    collection: mocks.collection,
  }),
  Timestamp: {
    now: mocks.now,
  },
}));

import {createAvatarUploadIntent} from
  "../../src/memberAvatars/createAvatarUploadIntent";

const version = "123e4567-e89b-42d3-a456-426614174000";

describe("createAvatarUploadIntent", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.now.mockReturnValue({seconds: 123, nanoseconds: 0});
    mocks.collection.mockReturnValue({doc: mocks.doc});
    mocks.doc.mockReturnValue({create: mocks.create});
    mocks.create.mockResolvedValue(undefined);
  });

  it("persists an intent before uploading", async () => {
    await createAvatarUploadIntent("member-1", version);

    expect(mocks.collection).toHaveBeenCalledWith(
      "avatarUploadIntents",
    );
    expect(mocks.doc).toHaveBeenCalledWith(version);

    expect(mocks.create).toHaveBeenCalledWith({
      memberId: "member-1",
      version,
      objectPath: `member-avatars/member-1/${version}.webp`,
      status: "pending",
      createdAt: {seconds: 123, nanoseconds: 0},
    });
  });

  it("rejects invalid versions without writing", async () => {
    await expect(createAvatarUploadIntent(
      "member-1", "invalid-version",
    )).rejects.toThrow("INVALID_AVATAR_PATH");

    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("propagates Firestore failures", async () => {
    mocks.create.mockRejectedValue(new Error("FIRESTORE_UNAVAILABLE"));

    await expect(createAvatarUploadIntent(
      "member-1", version,
    )).rejects.toThrow("FIRESTORE_UNAVAILABLE");
  });
});
