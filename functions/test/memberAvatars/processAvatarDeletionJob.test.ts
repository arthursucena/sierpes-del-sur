import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  claim: vi.fn(),
  avatarGet: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
  remove: vi.fn(),
  complete: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => ({
    collection: mocks.collection,
  }),
}));

vi.mock("../../src/memberAvatars/claimAvatarDeletionJob", () => ({
  claimAvatarDeletionJob: mocks.claim,
}));

vi.mock("../../src/memberAvatars/deleteAvatarObject", () => ({
  deleteAvatarObject: mocks.remove,
}));

vi.mock("../../src/memberAvatars/completeAvatarDeletionJob", () => ({
  completeAvatarDeletionJob: mocks.complete,
}));

import {
  processAvatarDeletionJob,
} from "../../src/memberAvatars/processAvatarDeletionJob";

const version = "123e4567-e89b-42d3-a456-426614174001";
const currentVersion = "123e4567-e89b-42d3-a456-426614174000";

describe("processAvatarDeletionJob", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.claim.mockResolvedValue({
      memberId: "member-1",
      version,
      generation: "123456789",
      leaseToken: "lease-1",
    });

    mocks.doc.mockReturnValue({get: mocks.avatarGet});
    mocks.collection.mockReturnValue({doc: mocks.doc});

    mocks.avatarGet.mockResolvedValue({
      exists: true,
      get: () => currentVersion,
    });

    mocks.remove.mockResolvedValue(undefined);
    mocks.complete.mockResolvedValue(undefined);
  });

  it("skips a job that cannot be claimed", async () => {
    mocks.claim.mockResolvedValue(null);

    await expect(
      processAvatarDeletionJob("job-1"),
    ).resolves.toBe("skipped");

    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("deletes an old avatar using the lease token", async () => {
    await expect(
      processAvatarDeletionJob("job-1"),
    ).resolves.toBe("completed");

    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(
      "member-1", version, "123456789",
    );

    expect(mocks.complete).toHaveBeenCalledExactlyOnceWith(
      "job-1", "member-1", version, "123456789", "lease-1",
    );

    expect(mocks.remove.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.complete.mock.invocationCallOrder[0]);
  });

  it("never deletes the current avatar", async () => {
    mocks.avatarGet.mockResolvedValue({
      exists: true,
      get: () => version,
    });

    await expect(
      processAvatarDeletionJob("job-1"),
    ).rejects.toThrow("AVATAR_DELETION_TARGET_IS_CURRENT");

    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("keeps the job when Storage deletion fails", async () => {
    mocks.remove.mockRejectedValue(new Error("STORAGE_UNAVAILABLE"));

    await expect(
      processAvatarDeletionJob("job-1"),
    ).rejects.toThrow("STORAGE_UNAVAILABLE");

    expect(mocks.complete).not.toHaveBeenCalled();
  });

  it("reports a Firestore completion failure", async () => {
    mocks.complete.mockRejectedValue(
      new Error("FIRESTORE_UNAVAILABLE"),
    );

    await expect(
      processAvatarDeletionJob("job-1"),
    ).rejects.toThrow("FIRESTORE_UNAVAILABLE");

    expect(mocks.remove).toHaveBeenCalledOnce();
  });

  it("does not read or delete an already claimed job", async () => {
    mocks.claim.mockResolvedValue(null);

    await expect(
      processAvatarDeletionJob("job-1"),
    ).resolves.toBe("skipped");

    expect(mocks.collection).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
