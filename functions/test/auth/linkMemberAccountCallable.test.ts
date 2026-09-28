import {CallableRequest} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleLinkMemberAccount,
} from "../../src/auth/linkMemberAccountCallable";

/**
 * Creates the minimum callable request required by boundary tests.
 *
 * @param {Partial<CallableRequest<unknown>>} overrides Request overrides.
 * @return {CallableRequest<unknown>} Callable request fixture.
 */
function createRequest(
  overrides: Partial<CallableRequest<unknown>> = {},
): CallableRequest<unknown> {
  return {
    data: {},
    rawRequest: {} as CallableRequest<unknown>["rawRequest"],
    acceptsStreaming: false,
    ...overrides,
  };
}

describe("linkMemberAccount callable boundary", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleLinkMemberAccount(createRequest(), service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects callers without a verified email", async () => {
    const service = vi.fn();

    const request = createRequest({
      auth: {
        uid: "uid-1",
        token: {
          email: "member@example.com",
          email_verified: false,
        },
      } as CallableRequest<unknown>["auth"],
    });

    await expect(
      handleLinkMemberAccount(request, service),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("uses identity exclusively from the verified auth token", async () => {
    const service = vi.fn().mockResolvedValue({
      status: "linked",
      memberId: "member-1",
    });

    const request = createRequest({
      data: {
        memberId: "arthur",
        role: "admin",
        email: "attacker@example.com",
      },
      auth: {
        uid: "trusted-uid",
        token: {
          email: "trusted@example.com",
          email_verified: true,
        },
      } as CallableRequest<unknown>["auth"],
    });

    await expect(
      handleLinkMemberAccount(request, service),
    ).resolves.toEqual({
      status: "linked",
      memberId: "member-1",
    });

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      uid: "trusted-uid",
      email: "trusted@example.com",
      emailVerified: true,
    });
  });

  it("maps member claim conflicts to already-exists", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("MEMBER_ALREADY_CLAIMED"));

    const request = createRequest({
      auth: {
        uid: "uid-1",
        token: {
          email: "member@example.com",
          email_verified: true,
        },
      } as CallableRequest<unknown>["auth"],
    });

    await expect(
      handleLinkMemberAccount(request, service),
    ).rejects.toMatchObject({
      code: "already-exists",
    });
  });
});
