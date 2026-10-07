import {HttpsError} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleListMemberProfiles,
} from "../../src/memberProfiles/listMemberProfilesCallable";
import {
  type MemberDirectoryEntry,
} from "../../src/memberProfiles/memberDirectoryProjection";

/**
 * Builds a minimal callable request for handler tests.
 *
 * @param {string | undefined} uid Optional authenticated user id.
 * @return {object} Minimal callable request.
 */
function request(uid?: string) {
  return {
    auth: uid ? {uid} : undefined,
    data: undefined,
  } as never;
}

describe("handleListMemberProfiles", () => {
  it(
    "rejects unauthenticated callers without invoking the service",
    async () => {
      const service = vi.fn();

      await expect(
        handleListMemberProfiles(request(), service),
      ).rejects.toMatchObject({
        code: "unauthenticated",
      } satisfies Partial<HttpsError>);

      expect(service).not.toHaveBeenCalled();
    },
  );

  it("passes only the authenticated uid to the service", async () => {
    const result: MemberDirectoryEntry[] = [
      {
        memberId: "member-1",
        displayName: "Socio Uno",
      },
    ];
    const service = vi.fn(async () => result);

    await expect(
      handleListMemberProfiles(request("user-1"), service),
    ).resolves.toEqual(result);

    expect(service).toHaveBeenCalledTimes(1);
    expect(service).toHaveBeenCalledWith({
      uid: "user-1",
    });
  });

  it.each([
    "ACCOUNT_NOT_FOUND",
    "MEMBER_IDENTITY_REQUIRED",
    "CALLER_MEMBER_NOT_FOUND",
  ])("maps %s to failed-precondition", async (domainCode) => {
    const service = vi.fn(async () => {
      throw new Error(domainCode);
    });

    await expect(
      handleListMemberProfiles(request("user-1"), service),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    } satisfies Partial<HttpsError>);
  });

  it("maps invalid uid to invalid-argument", async () => {
    const service = vi.fn(async () => {
      throw new Error("INVALID_UID");
    });

    await expect(
      handleListMemberProfiles(request("user-1"), service),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    } satisfies Partial<HttpsError>);
  });

  it.each([
    "INVALID_MEMBER_DATA",
    "INVALID_MEMBER_PROFILE_DATA",
  ])("fails closed for %s", async (domainCode) => {
    const service = vi.fn(async () => {
      throw new Error(domainCode);
    });

    await expect(
      handleListMemberProfiles(request("user-1"), service),
    ).rejects.toMatchObject({
      code: "internal",
    } satisfies Partial<HttpsError>);
  });

  it("maps unexpected failures to internal", async () => {
    const service = vi.fn(async () => {
      throw new Error("UNEXPECTED_FAILURE");
    });

    await expect(
      handleListMemberProfiles(request("user-1"), service),
    ).rejects.toMatchObject({
      code: "internal",
    } satisfies Partial<HttpsError>);
  });
});
