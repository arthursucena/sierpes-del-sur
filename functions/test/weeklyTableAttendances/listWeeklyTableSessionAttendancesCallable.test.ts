import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleListWeeklyTableSessionAttendances,
} from "../../src/weeklyTableAttendances/listWeeklyTableSessionAttendancesCallable";

type TestRequest = CallableRequest<{
  sessionId?: unknown;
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

describe("handleListWeeklyTableSessionAttendances", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleListWeeklyTableSessionAttendances(
        request({sessionId: "table-1__2026-10-09"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {},
    {sessionId: ""},
    {sessionId: "   "},
    {sessionId: 123},
    {sessionId: null},
  ])("rejects an invalid session id", async (data) => {
    const service = vi.fn();

    await expect(
      handleListWeeklyTableSessionAttendances(
        request(data, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives admin uid and normalizes the session id", async () => {
    const service = vi.fn().mockResolvedValue([
      {
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member-1",
        source: "manual",
      },
    ]);

    const result = await handleListWeeklyTableSessionAttendances(
      request(
        {sessionId: "  table-1__2026-10-09  "},
        "admin-uid",
      ),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      adminUid: "admin-uid",
      sessionId: "table-1__2026-10-09",
    });

    expect(result).toEqual([
      {
        sessionId: "table-1__2026-10-09",
        weeklyTableId: "table-1",
        memberId: "member-1",
        source: "manual",
      },
    ]);
  });

  it("preserves an empty attendance list", async () => {
    const service = vi.fn().mockResolvedValue([]);

    const result = await handleListWeeklyTableSessionAttendances(
      request(
        {sessionId: "table-1__2026-10-09"},
        "admin-uid",
      ),
      service,
    );

    expect(result).toEqual([]);
  });

  it.each([
    ["ADMIN_REQUIRED", "permission-denied"],
    ["ACCOUNT_NOT_FOUND", "permission-denied"],
    ["INVALID_WEEKLY_TABLE_SESSION_ID", "invalid-argument"],
    ["WEEKLY_TABLE_SESSION_NOT_FOUND", "not-found"],
    ["INVALID_WEEKLY_TABLE_ATTENDANCE", "internal"],
    ["UNEXPECTED_ERROR", "internal"],
  ] as const)(
    "maps %s to %s",
    async (serviceError, expectedCode) => {
      const service = vi
        .fn()
        .mockRejectedValue(new Error(serviceError));

      try {
        await handleListWeeklyTableSessionAttendances(
          request(
            {sessionId: "table-1__2026-10-09"},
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
