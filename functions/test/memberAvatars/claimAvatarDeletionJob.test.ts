import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  runTransaction: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
}));

vi.mock("firebase-admin/firestore", async (importOriginal) => {
  const original = await importOriginal<
    typeof import("firebase-admin/firestore")
  >();

  return {
    ...original,
    getFirestore: () => ({
      collection: mocks.collection,
      runTransaction: mocks.runTransaction,
    }),
  };
});

import {Timestamp} from "firebase-admin/firestore";
import {
  claimAvatarDeletionJob,
} from "../../src/memberAvatars/claimAvatarDeletionJob";

const version = "123e4567-e89b-42d3-a456-426614174001";

describe("claimAvatarDeletionJob", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.doc.mockReturnValue({id: "job-1"});
    mocks.collection.mockReturnValue({doc: mocks.doc});

    mocks.runTransaction.mockImplementation(
      (callback: (transaction: unknown) => unknown) =>
        callback({
          get: mocks.get,
          update: mocks.update,
        }),
    );

    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "123456789",
        status: "pending",
        attempts: 0,
      })[field],
    });
  });

  it("claims an available job", async () => {
    const result = await claimAvatarDeletionJob("job-1");

    expect(result).toEqual({
      memberId: "member-1",
      version,
      generation: "123456789",
      leaseToken: expect.any(String),
    });

    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        status: "processing",
        leaseToken: result?.leaseToken,
        leaseUntil: expect.any(Timestamp),
        attempts: 1,
      }),
    );
  });

  it("skips a job with an active lease", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "123456789",
        status: "processing",
        attempts: 1,
        leaseToken: "previous-lease",
        leaseUntil: Timestamp.fromMillis(Date.now() + 120_000),
      })[field],
    });

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).resolves.toBeNull();

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("reclaims a job with an expired lease", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "123456789",
        status: "processing",
        attempts: 2,
        leaseToken: "expired-lease",
        leaseUntil: Timestamp.fromMillis(Date.now() - 120_000),
      })[field],
    });

    const result = await claimAvatarDeletionJob("job-1");

    expect(result?.leaseToken).toEqual(expect.any(String));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({attempts: 3}),
    );
  });

  it("rejects a pending job without generation", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        status: "pending",
        attempts: 0,
      })[field],
    });

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).rejects.toThrow("INVALID_AVATAR_DELETION_JOB");

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects a pending job with invalid generation", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "invalid",
        status: "pending",
        attempts: 0,
      })[field],
    });

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).rejects.toThrow("INVALID_AVATAR_DELETION_JOB");

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([
    "blocked_missing_generation",
    "completed",
  ])("skips a job in state %s", async (status) => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "123456789",
        status,
        attempts: 0,
      })[field],
    });

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).resolves.toBeNull();

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects an unknown job state", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "123456789",
        status: "unexpected",
        attempts: 0,
      })[field],
    });

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).rejects.toThrow("INVALID_AVATAR_DELETION_JOB");

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects a processing job without a valid lease", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        memberId: "member-1",
        version,
        generation: "123456789",
        status: "processing",
        attempts: 1,
      })[field],
    });

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).rejects.toThrow("INVALID_AVATAR_DELETION_JOB");

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("skips a missing job", async () => {
    mocks.get.mockResolvedValue({exists: false});

    await expect(
      claimAvatarDeletionJob("job-1"),
    ).resolves.toBeNull();

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects an invalid job identifier", async () => {
    await expect(
      claimAvatarDeletionJob("../job"),
    ).rejects.toThrow("INVALID_AVATAR_DELETION_JOB_ID");

    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });
});
