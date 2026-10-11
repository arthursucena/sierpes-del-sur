import {describe, expect, it, vi} from "vitest";
import {HttpsError} from "firebase-functions/v2/https";
import {handleGetMemberAvatar} from
  "../../src/memberAvatars/getMemberAvatarCallable";

function request(data: unknown, uid?: string) {
  return {
    data,
    auth: uid ? {uid} : undefined,
  } as Parameters<typeof handleGetMemberAvatar>[0];
}

describe("handleGetMemberAvatar", () => {
  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(handleGetMemberAvatar(
      request({memberId: "member-1"}),
      service,
    )).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects invalid member identifiers", async () => {
    const service = vi.fn();

    for (const data of [
      null,
      {},
      {memberId: ""},
      {memberId: "../member-1"},
      {memberId: "member-1", extra: true},
    ]) {
      await expect(handleGetMemberAvatar(
        request(data, "user-1"),
        service,
      )).rejects.toMatchObject({
        code: "invalid-argument",
      });
    }

    expect(service).not.toHaveBeenCalled();
  });

  it("passes authenticated identity to the service", async () => {
    const service = vi.fn().mockResolvedValue({
      contentType: "image/webp",
      base64: "dGVzdA==",
      version: "version-1",
    });

    const result = await handleGetMemberAvatar(
      request({memberId: "member-2"}, "user-1"),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      uid: "user-1",
      memberId: "member-2",
    });

    expect(result?.contentType).toBe("image/webp");
  });

  it("returns null when no avatar exists", async () => {
    const service = vi.fn().mockResolvedValue(null);

    await expect(handleGetMemberAvatar(
      request({memberId: "member-1"}, "user-1"),
      service,
    )).resolves.toBeNull();
  });

  it("hides private avatar access", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("AVATAR_ACCESS_DENIED"),
    );

    await expect(handleGetMemberAvatar(
      request({memberId: "member-2"}, "user-1"),
      service,
    )).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps nonexistent members to not-found", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("MEMBER_NOT_FOUND"),
    );

    await expect(handleGetMemberAvatar(
      request({memberId: "member-2"}, "user-1"),
      service,
    )).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("does not expose internal storage failures", async () => {
    const service = vi.fn().mockRejectedValue(
      new Error("STORAGE_PRIVATE_DETAILS"),
    );

    try {
      await handleGetMemberAvatar(
        request({memberId: "member-1"}, "user-1"),
        service,
      );
      throw new Error("EXPECTED_ERROR");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpsError);
      expect(error).toMatchObject({
        code: "internal",
      });
      expect((error as Error).message)
        .not.toContain("STORAGE_PRIVATE_DETAILS");
    }
  });
});
