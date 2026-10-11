import {beforeEach, describe, expect, it, vi} from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  doc: vi.fn(),
  collection: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => ({
    collection: mocks.collection,
    runTransaction: mocks.runTransaction,
  }),
}));

import {
  AvatarConflictError,
  publishAvatar,
} from "../../src/memberAvatars/publishAvatar";

const next = {
  objectPath: "member-avatars/member-1/new.webp",
  version: "new",
  contentType: "image/webp" as const,
};

describe("publishAvatar", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.doc.mockReturnValue({id: "member-1"});
    mocks.collection.mockReturnValue({doc: mocks.doc});
    mocks.runTransaction.mockImplementation((callback) =>
      callback({
        get: mocks.get,
        set: mocks.set,
        update: mocks.update,
        create: mocks.create,
      }));
  });

  it("publishes the first avatar", async () => {
    mocks.get.mockResolvedValue({exists: false});

    const previousVersion = await publishAvatar("member-1", next, null);

    expect(previousVersion).toEqual({
      previousVersion: null,
      deletionJobId: null,
    });
    expect(mocks.create).not.toHaveBeenCalled();

    expect(mocks.set).toHaveBeenCalledWith(
      expect.anything(),
      next,
    );
  });

  it("replaces the expected version", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        version: "123e4567-e89b-42d3-a456-426614174001",
      })[field],
    });

    const previousVersion = await publishAvatar("member-1", next, "123e4567-e89b-42d3-a456-426614174001");

    expect(previousVersion).toEqual({
      previousVersion: "123e4567-e89b-42d3-a456-426614174001",
      deletionJobId: "member-1",
    });
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        memberId: "member-1",
        version: "123e4567-e89b-42d3-a456-426614174001",
        status: "blocked_missing_generation",
        attempts: 0,
      }),
    );

    expect(mocks.set).toHaveBeenCalledOnce();
  });

  it("publishes and finalizes a matching upload intent", async () => {
    const intentVersion = "123e4567-e89b-42d3-a456-426614174000";
    const intendedAvatar = {
      objectPath: `member-avatars/member-1/${intentVersion}.webp`,
      version: intentVersion,
      contentType: "image/webp" as const,
      generation: "123456789",
    };

    mocks.get
      .mockResolvedValueOnce({exists: false})
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) => ({
          memberId: "member-1",
          version: intentVersion,
          objectPath: intendedAvatar.objectPath,
          status: "pending",
        })[field],
      });

    await publishAvatar(
      "member-1",
      intendedAvatar,
      null,
      intentVersion,
    );

    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(mocks.set).toHaveBeenCalledWith(
      expect.anything(),
      intendedAvatar,
    );
    expect(mocks.update).toHaveBeenCalledWith(
      expect.anything(),
      {status: "published"},
    );
  });

  it("rejects an upload intent without object generation", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";
    const objectPath = `member-avatars/member-1/${version}.webp`;

    mocks.get
      .mockResolvedValueOnce({exists: false})
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) => ({
          memberId: "member-1",
          version,
          objectPath,
          status: "pending",
        })[field],
      });

    await expect(publishAvatar(
      "member-1",
      {objectPath, version, contentType: "image/webp"},
      null,
      version,
    )).rejects.toThrow("INVALID_AVATAR_OBJECT_GENERATION");

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects an invalid object generation", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";
    const objectPath = `member-avatars/member-1/${version}.webp`;

    mocks.get
      .mockResolvedValueOnce({exists: false})
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) => ({
          memberId: "member-1",
          version,
          objectPath,
          status: "pending",
        })[field],
      });

    await expect(publishAvatar(
      "member-1",
      {
        objectPath,
        version,
        contentType: "image/webp",
        generation: "invalid",
      },
      null,
      version,
    )).rejects.toThrow("INVALID_AVATAR_OBJECT_GENERATION");

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects a missing upload intent", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";

    mocks.get
      .mockResolvedValueOnce({exists: false})
      .mockResolvedValueOnce({exists: false});

    await expect(publishAvatar(
      "member-1",
      {
        objectPath: `member-avatars/member-1/${version}.webp`,
        version,
        contentType: "image/webp",
        generation: "123456789",
      },
      null,
      version,
    )).rejects.toThrow("AVATAR_UPLOAD_INTENT_INVALID");

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects an intent belonging to another member", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";
    const objectPath = `member-avatars/member-1/${version}.webp`;

    mocks.get
      .mockResolvedValueOnce({exists: false})
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) => ({
          memberId: "another-member",
          version,
          objectPath,
          status: "pending",
        })[field],
      });

    await expect(publishAvatar(
      "member-1",
      {objectPath, version, contentType: "image/webp", generation: "123456789"},
      null,
      version,
    )).rejects.toThrow("AVATAR_UPLOAD_INTENT_INVALID");

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects an already published intent", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";
    const objectPath = `member-avatars/member-1/${version}.webp`;

    mocks.get
      .mockResolvedValueOnce({exists: false})
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) => ({
          memberId: "member-1",
          version,
          objectPath,
          status: "published",
        })[field],
      });

    await expect(publishAvatar(
      "member-1",
      {objectPath, version, contentType: "image/webp", generation: "123456789"},
      null,
      version,
    )).rejects.toThrow("AVATAR_UPLOAD_INTENT_INVALID");

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects a stale expected avatar version", async () => {
    const version = "123e4567-e89b-42d3-a456-426614174000";
    const objectPath = `member-avatars/member-1/${version}.webp`;

    mocks.get
      .mockResolvedValueOnce({
        exists: true,
        get: () => "123e4567-e89b-42d3-a456-426614174099",
      })
      .mockResolvedValueOnce({
        exists: true,
        get: (field: string) => ({
          memberId: "member-1",
          version,
          objectPath,
          status: "pending",
        })[field],
      });

    await expect(publishAvatar(
      "member-1",
      {objectPath, version, contentType: "image/webp", generation: "123456789"},
      "123e4567-e89b-42d3-a456-426614174001",
      version,
    )).rejects.toBeInstanceOf(AvatarConflictError);

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("records the previous object generation in the deletion job", async () => {
    const previousVersion = "123e4567-e89b-42d3-a456-426614174001";

    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        version: previousVersion,
        generation: "987654321",
      })[field],
    });

    await publishAvatar("member-1", next, previousVersion);

    expect(mocks.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        memberId: "member-1",
        version: previousVersion,
        generation: "987654321",
        status: "pending",
      }),
    );
  });

  it("blocks deletion of a previous avatar without generation", async () => {
    const previousVersion = "123e4567-e89b-42d3-a456-426614174001";

    mocks.get.mockResolvedValue({
      exists: true,
      get: (field: string) => ({
        version: previousVersion,
      })[field],
    });

    await publishAvatar("member-1", next, previousVersion);

    expect(mocks.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        memberId: "member-1",
        version: previousVersion,
        status: "blocked_missing_generation",
      }),
    );
  });

  it("rejects conflicting versions", async () => {
    mocks.get.mockResolvedValue({
      exists: true,
      get: () => "another",
    });

    await expect(
      publishAvatar("member-1", next, "old"),
    ).rejects.toBeInstanceOf(AvatarConflictError);

    expect(mocks.set).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
