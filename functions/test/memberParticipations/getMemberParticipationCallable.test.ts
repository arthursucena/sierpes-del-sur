import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleGetMemberParticipation,
} from "../../src/memberParticipations/getMemberParticipationCallable";

type TestRequest = CallableRequest<{
  eventId?: unknown;
  memberId?: unknown;
}>;

/**
 * Creates a minimal callable request for boundary tests.
 *
 * @param {unknown} data Callable request data.
 * @param {string} uid Optional authenticated user id.
 * @return {TestRequest} Callable request fixture.
 */
function request(
  data: unknown,
  uid?: string,
): TestRequest {
  return {
    data,
    auth: uid ?
      {
        uid,
        token: {},
      } :
      undefined,
  } as TestRequest;
}

describe("handleGetMemberParticipation", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleGetMemberParticipation(
        request({
          eventId: "event-1",
          memberId: "member-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {},
    {eventId: "", memberId: "member-1"},
    {eventId: "   ", memberId: "member-1"},
    {eventId: 123, memberId: "member-1"},
    {eventId: "event-1", memberId: ""},
    {eventId: "event-1", memberId: "   "},
    {eventId: "event-1", memberId: 123},
  ])("rejects invalid identifiers", async (data) => {
    const service = vi.fn();

    await expect(
      handleGetMemberParticipation(
        request(data, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives admin uid and normalizes identifiers", async () => {
    const service = vi.fn().mockResolvedValue({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "staff"],
    });

    const result = await handleGetMemberParticipation(
      request(
        {
          eventId: "  event-1  ",
          memberId: "  member-1  ",
        },
        "admin-uid",
      ),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-uid",
      eventId: "event-1",
      memberId: "member-1",
    });

    expect(result).toEqual({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "staff"],
    });
  });

  it("preserves a null service result", async () => {
    const service = vi.fn().mockResolvedValue(null);

    const result = await handleGetMemberParticipation(
      request(
        {
          eventId: "event-1",
          memberId: "member-1",
        },
        "admin-uid",
      ),
      service,
    );

    expect(result).toBeNull();
  });

  it.each([
    ["ADMIN_REQUIRED", "permission-denied"],
    ["ACCOUNT_NOT_FOUND", "permission-denied"],
    ["INVALID_EVENT_ID", "invalid-argument"],
    ["INVALID_MEMBER_ID", "invalid-argument"],
    ["INVALID_PARTICIPATION_DATA", "internal"],
    ["UNEXPECTED_ERROR", "internal"],
  ] as const)(
    "maps %s to %s",
    async (serviceError, expectedCode) => {
      const service = vi
        .fn()
        .mockRejectedValue(new Error(serviceError));

      try {
        await handleGetMemberParticipation(
          request(
            {
              eventId: "event-1",
              memberId: "member-1",
            },
            "admin-uid",
          ),
          service,
        );
        throw new Error("Expected callable to reject");
      } catch (error) {
        expect(error).toBeInstanceOf(HttpsError);
        expect((error as HttpsError).code).toBe(expectedCode);
      }
    },
  );
});
