import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => ({
    collection: mocks.collection,
  }),
}));

import {
  isAvatarVersionCurrent,
} from "../../src/memberAvatars/isAvatarVersionCurrent";

const currentVersion = "123e4567-e89b-42d3-a456-426614174000";
const oldVersion = "123e4567-e89b-42d3-a456-426614174001";

describe("isAvatarVersionCurrent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.doc.mockReturnValue({get: mocks.get});
    mocks.collection.mockReturnValue({doc: mocks.doc});
  });

  it("identifies the current avatar", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: () => currentVersion,
    });

    await expect(
      isAvatarVersionCurrent("member-1", currentVersion),
    ).resolves.toBe(true);
  });

  it("identifies an old avatar", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: () => currentVersion,
    });

    await expect(
      isAvatarVersionCurrent("member-1", oldVersion),
    ).resolves.toBe(false);
  });

  it("handles a member without an avatar", async () => {
    mocks.get.mockResolvedValue({exists: false});

    await expect(
      isAvatarVersionCurrent("member-1", oldVersion),
    ).resolves.toBe(false);
  });

  it("rejects invalid avatar identifiers", async () => {
    await expect(
      isAvatarVersionCurrent("member-1", "../invalid"),
    ).rejects.toThrow("INVALID_AVATAR_PATH");

    expect(mocks.collection).not.toHaveBeenCalled();
  });
});
