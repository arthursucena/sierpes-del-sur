import {describe, expect, it, vi} from "vitest";

import {defaultMemberProfileVisibility} from
  "../../src/memberProfiles/memberProfile";
import {handleUpdateMyMemberProfile} from
  "../../src/memberProfiles/updateMyMemberProfileCallable";

const profile = {
  publicName: "Arthur",
  bio: "",
  favoriteSystems: [],
  visibility: defaultMemberProfileVisibility,
};

describe("handleUpdateMyMemberProfile", () => {
  it("passes authenticated uid and profile to the service", async () => {
    const service = vi.fn(async () => ({
      memberId: "member-1",
      profile,
    }));

    const result = await handleUpdateMyMemberProfile(
      {
        auth: {
          uid: "user-1",
        },
        data: {
          profile,
          uid: "attacker-controlled",
          memberId: "another-member",
        },
      } as never,
      service,
    );

    expect(service).toHaveBeenCalledWith({
      uid: "user-1",
      profile,
    });

    expect(result.memberId).toBe("member-1");
  });

  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleUpdateMyMemberProfile(
        {
          data: {
            profile,
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects requests without a profile", async () => {
    const service = vi.fn();

    await expect(
      handleUpdateMyMemberProfile(
        {
          auth: {
            uid: "user-1",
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

  it("maps invalid profile to invalid argument", async () => {
    const service = vi.fn(async () => {
      throw new Error("INVALID_MEMBER_PROFILE");
    });

    await expect(
      handleUpdateMyMemberProfile(
        {
          auth: {
            uid: "user-1",
          },
          data: {
            profile,
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });
  });

  it("maps invalid member identity to permission denied", async () => {
    const service = vi.fn(async () => {
      throw new Error("MEMBER_IDENTITY_REQUIRED");
    });

    await expect(
      handleUpdateMyMemberProfile(
        {
          auth: {
            uid: "user-1",
          },
          data: {
            profile,
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });
});
