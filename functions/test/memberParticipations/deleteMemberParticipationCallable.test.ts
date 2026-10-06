import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleDeleteMemberParticipation,
} from "../../src/memberParticipations/deleteMemberParticipationCallable";

type TestRequest = CallableRequest<{
  eventId?: unknown;
  memberId?: unknown;
}>;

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

describe("handleDeleteMemberParticipation", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleDeleteMemberParticipation(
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
    {eventId: "event-1", memberId: ""},
    {eventId: 123, memberId: "member-1"},
    {eventId: "event-1", memberId: null},
  ])("rejects invalid identifiers", async (data) => {
    const service = vi.fn();

    await expect(
      handleDeleteMemberParticipation(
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
      deleted: true,
    });

    const result = await handleDeleteMemberParticipation(
      request(
        {
          eventId: " event-1 ",
          memberId: " member-1 ",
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

    expect(result.deleted).toBe(true);
  });

  it.each([
    ["ACCOUNT_NOT_FOUND", "permission-denied"],
    ["ADMIN_REQUIRED", "permission-denied"],
    ["INVALID_EVENT_ID", "invalid-argument"],
    ["INVALID_MEMBER_ID", "invalid-argument"],
    ["EVENT_NOT_FOUND", "not-found"],
    ["MEMBER_NOT_FOUND", "not-found"],
    ["PARTICIPATION_NOT_FOUND", "not-found"],
    ["PARTICIPATION_MISMATCH", "internal"],
    ["UNEXPECTED_ERROR", "internal"],
  ] as const)(
    "maps %s to %s",
    async (serviceError, expectedCode) => {
      const service = vi
        .fn()
        .mockRejectedValue(new Error(serviceError));

      try {
        await handleDeleteMemberParticipation(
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
