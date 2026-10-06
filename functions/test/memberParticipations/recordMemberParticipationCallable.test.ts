import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleRecordMemberParticipation,
} from "../../src/memberParticipations/recordMemberParticipationCallable";

type TestRequest = CallableRequest<{
  eventId?: unknown;
  memberId?: unknown;
  roles?: unknown;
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

describe("handleRecordMemberParticipation", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleRecordMemberParticipation(
        request({
          eventId: "event-1",
          memberId: "member-1",
          roles: ["player"],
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
    {eventId: "", memberId: "member-1", roles: ["player"]},
    {eventId: "   ", memberId: "member-1", roles: ["player"]},
    {eventId: 123, memberId: "member-1", roles: ["player"]},
  ])("rejects an invalid event id", async (data) => {
    const service = vi.fn();

    await expect(
      handleRecordMemberParticipation(
        request(data, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {
      eventId: "event-1",
      memberId: "",
      roles: ["player"],
    },
    {
      eventId: "event-1",
      memberId: "   ",
      roles: ["player"],
    },
    {
      eventId: "event-1",
      memberId: 123,
      roles: ["player"],
    },
  ])("rejects an invalid member id", async (data) => {
    const service = vi.fn();

    await expect(
      handleRecordMemberParticipation(
        request(data, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {
      eventId: "event-1",
      memberId: "member-1",
      roles: [],
    },
    {
      eventId: "event-1",
      memberId: "member-1",
      roles: "player",
    },
    {
      eventId: "event-1",
      memberId: "member-1",
      roles: ["invalid-role"],
    },
  ])("rejects invalid participation roles", async (data) => {
    const service = vi.fn();

    await expect(
      handleRecordMemberParticipation(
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
      created: true,
    });

    const result = await handleRecordMemberParticipation(
      request(
        {
          eventId: "  event-1  ",
          memberId: "  member-1  ",
          roles: ["player", "staff"],
        },
        "admin-uid",
      ),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-uid",
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "staff"],
    });

    expect(result).toEqual({
      participationId: "event-1__member-1",
      eventId: "event-1",
      memberId: "member-1",
      roles: ["player", "staff"],
      created: true,
    });
  });

  it.each([
    ["ADMIN_REQUIRED", "permission-denied"],
    ["ACCOUNT_NOT_FOUND", "permission-denied"],
    ["EVENT_NOT_FOUND", "not-found"],
    ["MEMBER_NOT_FOUND", "not-found"],
    ["INVALID_EVENT_ID", "invalid-argument"],
    ["INVALID_MEMBER_ID", "invalid-argument"],
    ["INVALID_PARTICIPATION_ROLES", "invalid-argument"],
    ["UNEXPECTED_ERROR", "internal"],
  ] as const)(
    "maps %s to %s",
    async (serviceError, expectedCode) => {
      const service = vi
        .fn()
        .mockRejectedValue(new Error(serviceError));

      try {
        await handleRecordMemberParticipation(
          request(
            {
              eventId: "event-1",
              memberId: "member-1",
              roles: ["player"],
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
