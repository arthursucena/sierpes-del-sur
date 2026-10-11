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
import {completeAvatarDeletionJob} from
  "../../src/memberAvatars/completeAvatarDeletionJob";

const version = "123e4567-e89b-42d3-a456-426614174001";
const generation = "123456789";

const finish = (token = "lease-1") =>
  completeAvatarDeletionJob(
    "job-1", "member-1", version, generation, token,
  );

describe("completeAvatarDeletionJob", () => {
  let data: Record<string, unknown>;

  beforeEach(() => {
    vi.clearAllMocks();

    data = {
      memberId: "member-1",
      version,
      generation,
      status: "processing",
      leaseToken: "lease-1",
      leaseUntil: Timestamp.fromMillis(Date.now() + 120_000),
    };

    mocks.doc.mockReturnValue({id: "job-1"});
    mocks.collection.mockReturnValue({doc: mocks.doc});

    mocks.runTransaction.mockImplementation(
      (callback: (transaction: unknown) => unknown) =>
        callback({
          get: mocks.get,
          update: mocks.update,
        }),
    );

    mocks.get.mockImplementation(async () => ({
      exists: true,
      get: (field: string) => data[field],
    }));
  });

  it("marks a claimed job completed without deleting it", async () => {
    await finish();

    expect(mocks.update).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({
        status: "completed",
        completedAt: expect.any(Timestamp),
      }),
    );
  });

  it("rejects an incorrect lease token", async () => {
    await expect(finish("wrong")).rejects.toThrow(
      "AVATAR_DELETION_LEASE_MISMATCH",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects an expired lease", async () => {
    data.leaseUntil = Timestamp.fromMillis(Date.now() - 120_000);
    await expect(finish()).rejects.toThrow(
      "AVATAR_DELETION_LEASE_EXPIRED",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects a pending job", async () => {
    data.status = "pending";
    await expect(finish()).rejects.toThrow(
      "AVATAR_DELETION_LEASE_MISMATCH",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects a completed job", async () => {
    data.status = "completed";
    await expect(finish()).rejects.toThrow(
      "AVATAR_DELETION_LEASE_MISMATCH",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects mismatched generations", async () => {
    data.generation = "987654321";
    await expect(finish()).rejects.toThrow(
      "AVATAR_DELETION_JOB_MISMATCH",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects missing jobs", async () => {
    mocks.get.mockResolvedValue({exists: false});
    await expect(finish()).rejects.toThrow(
      "AVATAR_DELETION_JOB_NOT_FOUND",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects missing lease tokens", async () => {
    await expect(finish("")).rejects.toThrow(
      "INVALID_AVATAR_DELETION_LEASE_TOKEN",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
