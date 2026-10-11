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

import {isAvatarVersionPublished} from
  "../../src/memberAvatars/isAvatarVersionPublished";

const version = "123e4567-e89b-42d3-a456-426614174000";

describe("isAvatarVersionPublished", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.collection.mockReturnValue({doc: mocks.doc});
    mocks.doc.mockReturnValue({get: mocks.get});
  });

  it("recognizes the currently published version", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: () => version,
    });

    await expect(isAvatarVersionPublished(
      "member-1", version,
    )).resolves.toBe(true);
  });

  it("rejects a different version", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: () => "another-version",
    });

    await expect(isAvatarVersionPublished(
      "member-1", version,
    )).resolves.toBe(false);
  });

  it("handles a member without a published avatar", async () => {
    mocks.get.mockResolvedValue({
      exists: false,
    });

    await expect(isAvatarVersionPublished(
      "member-1", version,
    )).resolves.toBe(false);
  });

  it("propagates Firestore failures instead of assuming false", async () => {
    mocks.get.mockRejectedValue(new Error("FIRESTORE_UNAVAILABLE"));

    await expect(isAvatarVersionPublished(
      "member-1", version,
    )).rejects.toThrow("FIRESTORE_UNAVAILABLE");
  });

  it("rejects invalid identifiers before reading Firestore", async () => {
    await expect(isAvatarVersionPublished(
      "member-1", "invalid-version",
    )).rejects.toThrow("INVALID_AVATAR_PATH");

    expect(mocks.get).not.toHaveBeenCalled();
  });
});
