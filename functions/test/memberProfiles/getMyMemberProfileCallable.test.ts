import {describe, expect, it, vi} from "vitest";
import {HttpsError} from "firebase-functions/v2/https";

import {handleGetMyMemberProfile} from
  "../../src/memberProfiles/getMyMemberProfileCallable";
import {defaultMemberProfileVisibility} from
  "../../src/memberProfiles/memberProfile";

const result = {
  memberId: "member-1",
  profile: {
    publicName: "Arthur",
    bio: "",
    favoriteSystems: [],
    visibility: defaultMemberProfileVisibility,
  },
};

describe("handleGetMyMemberProfile", () => {
  it("derives identity exclusively from authenticated uid", async () => {
    const service = vi.fn(async () => result);

    const response = await handleGetMyMemberProfile(
      {
        auth: {
          uid: "user-1",
        },
      } as never,
      service,
    );

    expect(service).toHaveBeenCalledWith({
      uid: "user-1",
    });
    expect(response).toEqual(result);
  });

  it("rejects unauthenticated requests", async () => {
    const service = vi.fn();

    await expect(
      handleGetMyMemberProfile({} as never, service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("maps invalid member identity to permission denied", async () => {
    const service = vi.fn(async () => {
      throw new Error("MEMBER_IDENTITY_REQUIRED");
    });

    await expect(
      handleGetMyMemberProfile(
        {
          auth: {
            uid: "user-1",
          },
        } as never,
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps inconsistent stored profile to internal", async () => {
    const service = vi.fn(async () => {
      throw new Error("INVALID_MEMBER_PROFILE_DATA");
    });

    try {
      await handleGetMyMemberProfile(
        {
          auth: {
            uid: "user-1",
          },
        } as never,
        service,
      );
      throw new Error("EXPECTED_ERROR");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpsError);
      expect((error as HttpsError).code).toBe("internal");
    }
  });
});
