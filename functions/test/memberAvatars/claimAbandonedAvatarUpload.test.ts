import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => {
  class Timestamp {
    constructor(private readonly millis: number) {}

    toMillis() {
      return this.millis;
    }

    static now() {
      return new Timestamp(Date.now());
    }

    static fromMillis(value: number) {
      return new Timestamp(value);
    }
  }

  return {
    Timestamp,
    getFirestore: () => ({
      collection: mocks.collection,
      runTransaction: mocks.runTransaction,
    }),
  };
});

import {Timestamp} from "firebase-admin/firestore";
import {
  claimAbandonedAvatarUpload,
} from "../../src/memberAvatars/claimAbandonedAvatarUpload";

const memberId = "member-1";
const version = "123e4567-e89b-42d3-a456-426614174000";
const objectPath = `member-avatars/${memberId}/${version}.webp`;

function intent(
  status: string,
  ageMs: number,
  leaseUntil?: Timestamp,
) {
  const values: Record<string, unknown> = {
    memberId,
    version,
    objectPath,
    status,
    createdAt: Timestamp.fromMillis(Date.now() - ageMs),
    leaseUntil,
  };

  return {
    exists: true,
    get: (field: string) => values[field],
  };
}

describe("claimAbandonedAvatarUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.doc.mockReturnValue({id: version});
    mocks.collection.mockReturnValue({doc: mocks.doc});

    mocks.runTransaction.mockImplementation((callback) =>
      callback({
        get: mocks.get,
        update: mocks.update,
      })
    );
  });

  it("claims an old pending intent with a lease token", async () => {
    mocks.get
      .mockResolvedValueOnce(intent("pending", 7_200_000))
      .mockResolvedValueOnce({
        exists: false,
        get: vi.fn(),
      });

    const result = await claimAbandonedAvatarUpload(version);

    expect(result).toEqual({
      memberId,
      version,
      leaseToken: expect.any(String),
    });

    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        status: "cleaning",
        leaseToken: result?.leaseToken,
        leaseUntil: expect.any(Timestamp),
      }),
    );
  });

  it("does not reclaim an active cleaning lease", async () => {
    mocks.get.mockResolvedValue(intent(
      "cleaning",
      7_200_000,
      Timestamp.fromMillis(Date.now() + 60_000),
    ));

    await expect(
      claimAbandonedAvatarUpload(version),
    ).resolves.toBeNull();

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("reclaims an expired cleaning lease", async () => {
    mocks.get
      .mockResolvedValueOnce(intent(
        "cleaning",
        7_200_000,
        Timestamp.fromMillis(Date.now() - 60_000),
      ))
      .mockResolvedValueOnce({
        exists: false,
        get: vi.fn(),
      });

    const result = await claimAbandonedAvatarUpload(version);

    expect(result).toEqual({
      memberId,
      version,
      leaseToken: expect.any(String),
    });

    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        status: "cleaning",
        leaseToken: result?.leaseToken,
        leaseUntil: expect.any(Timestamp),
      }),
    );
  });

  it("does not claim the currently published avatar", async () => {
    mocks.get
      .mockResolvedValueOnce(intent("pending", 7_200_000))
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) =>
          field === "version" ? version : undefined,
      });

    await expect(
      claimAbandonedAvatarUpload(version),
    ).resolves.toBeNull();

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("does not claim a published intent", async () => {
    mocks.get.mockResolvedValue(intent("published", 7_200_000));

    await expect(
      claimAbandonedAvatarUpload(version),
    ).resolves.toBeNull();

    expect(mocks.update).not.toHaveBeenCalled();
  });
});
