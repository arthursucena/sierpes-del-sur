import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleCancelTableReservation,
} from "../../src/weeklyTables/cancelTableReservationCallable";

type TestRequest = CallableRequest<{
  reservationId?: unknown;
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

describe("handleCancelTableReservation", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleCancelTableReservation(
        request({reservationId: "reservation-1"}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it.each([
    {},
    {reservationId: ""},
    {reservationId: "   "},
    {reservationId: 123},
  ])("rejects an invalid reservation id", async (data) => {
    const service = vi.fn();

    await expect(
      handleCancelTableReservation(
        request(data, "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives the admin uid from authentication", async () => {
    const service = vi.fn().mockResolvedValue({
      reservationId: "reservation-1",
      status: "cancelled",
      changed: true,
    });

    const result = await handleCancelTableReservation(
      request(
        {reservationId: "  reservation-1  "},
        "admin-uid",
      ),
      service,
    );

    expect(service).toHaveBeenCalledWith({
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });

    expect(result).toEqual({
      reservationId: "reservation-1",
      status: "cancelled",
      changed: true,
    });
  });

  it.each([
    ["ADMIN_REQUIRED", "permission-denied"],
    ["ACCOUNT_NOT_FOUND", "permission-denied"],
    ["RESERVATION_NOT_FOUND", "not-found"],
    ["WEEKLY_TABLE_NOT_FOUND", "not-found"],
    ["INVALID_RESERVATION_ID", "invalid-argument"],
    ["INVALID_RESERVATION", "failed-precondition"],
    ["INVALID_WEEKLY_TABLE", "failed-precondition"],
    [
      "INVALID_WEEKLY_TABLE_CONFIRMED_COUNT",
      "failed-precondition",
    ],
    ["UNEXPECTED_ERROR", "internal"],
  ] as const)(
    "maps %s to %s",
    async (serviceError, expectedCode) => {
      const service = vi
        .fn()
        .mockRejectedValue(new Error(serviceError));

      try {
        await handleCancelTableReservation(
          request(
            {reservationId: "reservation-1"},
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
