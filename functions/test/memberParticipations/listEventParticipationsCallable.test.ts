import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleListEventParticipations,
} from "../../src/memberParticipations/listEventParticipationsCallable";

type TestRequest = CallableRequest<{
  eventId?: unknown;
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

describe("handleListEventParticipations", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleListEventParticipations(
        request({eventId: "event-1"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {},
    {eventId: ""},
    {eventId: "   "},
    {eventId: 123},
    {eventId: null},
  ])("rejects an invalid event id", async (data) => {
    const service = vi.fn();

    await expect(
      handleListEventParticipations(
        request(data, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives admin uid and normalizes the event id", async () => {
    const service = vi.fn().mockResolvedValue([
      {
        participationId: "event-1__member-1",
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player", "staff"],
      },
    ]);

    const result = await handleListEventParticipations(
      request(
        {eventId: "  event-1  "},
        "admin-uid",
      ),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-uid",
      eventId: "event-1",
    });

    expect(result).toEqual([
      {
        participationId: "event-1__member-1",
        eventId: "event-1",
        memberId: "member-1",
        roles: ["player", "staff"],
      },
    ]);
  });

  it("preserves an empty participation list", async () => {
    const service = vi.fn().mockResolvedValue([]);

    const result = await handleListEventParticipations(
      request(
        {eventId: "event-1"},
        "admin-uid",
      ),
      service,
    );

    expect(result).toEqual([]);
  });

  it.each([
    ["ADMIN_REQUIRED", "permission-denied"],
    ["ACCOUNT_NOT_FOUND", "permission-denied"],
    ["INVALID_EVENT_ID", "invalid-argument"],
    ["INVALID_PARTICIPATION_DATA", "internal"],
    ["UNEXPECTED_ERROR", "internal"],
  ] as const)(
    "maps %s to %s",
    async (serviceError, expectedCode) => {
      const service = vi
        .fn()
        .mockRejectedValue(new Error(serviceError));

      try {
        await handleListEventParticipations(
          request(
            {eventId: "event-1"},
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
