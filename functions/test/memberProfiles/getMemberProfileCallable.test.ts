import {describe, expect, it, vi} from "vitest";

import {handleGetMemberProfile} from
  "../../src/memberProfiles/getMemberProfileCallable";

const visibleProfile = {
  memberId: "target-member",
  displayName: "Target Member",
  publicName: "Target",
};

/**
 * Builds a successful profile service.
 *
 * @return {object} Mock service.
 */
function successfulService() {
  return vi.fn(async () => visibleProfile);
}

describe("handleGetMemberProfile", () => {
  it("derives caller identity only from authenticated uid", async () => {
    const service = successfulService();

    const result = await handleGetMemberProfile(
      {
        auth: {
          uid: "caller-user",
        },
        data: {
          memberId: "target-member",
          uid: "attacker-controlled",
          callerMemberId: "another-member",
        },
      } as never,
      service,
    );

    expect(service).toHaveBeenCalledWith({
      uid: "caller-user",
      memberId: "target-member",
    });

    expect(result).toEqual(visibleProfile);
  });

  it("rejects unauthenticated requests", async () => {
    const service = successfulService();

    await expect(
      handleGetMemberProfile(
        {
          data: {
            memberId: "target-member",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects missing target member id", async () => {
    const service = successfulService();

    await expect(
      handleGetMemberProfile(
        {
          auth: {
            uid: "caller-user",
          },
          data: {},
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("maps missing caller identity to failed precondition", async () => {
    const service = vi.fn(async () => {
      throw new Error("MEMBER_IDENTITY_NOT_FOUND");
    });

    await expect(
      handleGetMemberProfile(
        {
          auth: {
            uid: "caller-user",
          },
          data: {
            memberId: "target-member",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("maps missing target member to not found", async () => {
    const service = vi.fn(async () => {
      throw new Error("MEMBER_NOT_FOUND");
    });

    await expect(
      handleGetMemberProfile(
        {
          auth: {
            uid: "caller-user",
          },
          data: {
            memberId: "target-member",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("fails closed for inconsistent member activity", async () => {
    const service = vi.fn(async () => {
      throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
    });

    await expect(
      handleGetMemberProfile(
        {
          auth: {
            uid: "caller-user",
          },
          data: {
            memberId: "target-member",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });

  it("fails closed for inconsistent target data", async () => {
    const service = vi.fn(async () => {
      throw new Error("INVALID_MEMBER_PROFILE_DATA");
    });

    await expect(
      handleGetMemberProfile(
        {
          auth: {
            uid: "caller-user",
          },
          data: {
            memberId: "target-member",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });
});
