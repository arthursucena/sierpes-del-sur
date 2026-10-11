import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  collection: vi.fn(),
  processJob: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => ({collection: mocks.collection}),
}));

vi.mock("../../src/memberAvatars/processAvatarDeletionJob", () => ({
  processAvatarDeletionJob: mocks.processJob,
}));

import {processPendingAvatarDeletions} from
  "../../src/memberAvatars/processPendingAvatarDeletions";

describe("processPendingAvatarDeletions", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.collection.mockReturnValue({orderBy: mocks.orderBy});
    mocks.orderBy.mockReturnValue({limit: mocks.limit});
    mocks.limit.mockReturnValue({get: mocks.get});
  });

  it("processes pending jobs successfully", async () => {
    mocks.get.mockResolvedValue({
      size: 2,
      docs: [{id: "job-one"}, {id: "job-two"}],
    });

    mocks.processJob.mockResolvedValue("completed");

    await expect(processPendingAvatarDeletions()).resolves.toEqual({
      scanned: 2,
      completed: 2,
      skipped: 0,
      failed: 0,
    });

    expect(mocks.limit).toHaveBeenCalledWith(20);
    expect(mocks.processJob).toHaveBeenCalledTimes(2);
  });

  it("counts jobs skipped because of active leases", async () => {
    mocks.get.mockResolvedValue({
      size: 1,
      docs: [{id: "leased-job"}],
    });

    mocks.processJob.mockResolvedValue("skipped");

    await expect(processPendingAvatarDeletions()).resolves.toEqual({
      scanned: 1,
      completed: 0,
      skipped: 1,
      failed: 0,
    });
  });

  it("continues after an individual job fails", async () => {
    mocks.get.mockResolvedValue({
      size: 2,
      docs: [{id: "failed-job"}, {id: "successful-job"}],
    });

    mocks.processJob
      .mockRejectedValueOnce(new Error("STORAGE_FAILURE"))
      .mockResolvedValueOnce("completed");

    const consoleSpy = vi.spyOn(console, "error")
      .mockImplementation(() => undefined);

    try {
      await expect(processPendingAvatarDeletions()).resolves.toEqual({
        scanned: 2,
        completed: 1,
        skipped: 0,
        failed: 1,
      });
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
