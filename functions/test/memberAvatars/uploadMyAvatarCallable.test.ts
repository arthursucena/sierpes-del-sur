import {describe, expect, it, vi} from "vitest";
import {handleUploadMyAvatar} from
  "../../src/memberAvatars/uploadMyAvatarCallable";

describe("handleUploadMyAvatar", () => {
  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleUploadMyAvatar({data: {}} as never, service),
    ).rejects.toMatchObject({code: "unauthenticated"});

    expect(service).not.toHaveBeenCalled();
  });

  it("passes the authenticated UID to the service", async () => {
    const service = vi.fn().mockResolvedValue({version: "v1"});

    const result = await handleUploadMyAvatar({
      auth: {uid: "test-user-socio"},
      data: {base64: "image-data"},
    } as never, service);

    expect(result).toEqual({version: "v1"});
    expect(service).toHaveBeenCalledWith({
      uid: "test-user-socio",
      data: {base64: "image-data"},
    });
  });

  it("rejects avatar uploads for inactive members", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("AVATAR_ACCESS_DENIED"),
    );

    await expect(handleUploadMyAvatar({
      auth: {uid: "test-user-socio"},
      data: {},
    } as never, service)).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("reports version conflicts", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("AVATAR_VERSION_CONFLICT"),
    );

    await expect(handleUploadMyAvatar({
      auth: {uid: "test-user-socio"},
      data: {},
    } as never, service)).rejects.toMatchObject({
      code: "aborted",
    });
  });

  it("rejects invalid images", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("INVALID_AVATAR_IMAGE"),
    );

    await expect(handleUploadMyAvatar({
      auth: {uid: "test-user-socio"},
      data: {},
    } as never, service)).rejects.toMatchObject({
      code: "invalid-argument",
    });
  });
});
