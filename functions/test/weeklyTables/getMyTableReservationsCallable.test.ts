import {CallableRequest} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleGetMyTableReservations,
} from "../../src/weeklyTables/getMyTableReservationsCallable";

type TestRequest = CallableRequest<Record<string, unknown>>;

/**
 * Creates a minimal callable request for boundary tests.
 *
 * @param {string} uid Optional authenticated user id.
 * @param {Record<string, unknown>} data Caller-controlled request data.
 * @return {TestRequest} Callable request fixture.
 */
function createRequest(
  uid?: string,
  data: Record<string, unknown> = {},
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

describe("handleGetMyTableReservations", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleGetMyTableReservations(createRequest(), service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives member authority exclusively from authentication", async () => {
    const reservations = [
      {
        reservationId: "reservation-1",
        weeklyTableId: "table-1",
        status: "pending" as const,
      },
    ];

    const service = vi.fn().mockResolvedValue(reservations);

    await expect(
      handleGetMyTableReservations(
        createRequest("trusted-member-uid", {
          uid: "attacker-uid",
          memberId: "attacker-member",
          role: "admin",
        }),
        service,
      ),
    ).resolves.toEqual(reservations);

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      uid: "trusted-member-uid",
    });
  });

  it("maps a missing account to failed-precondition", async () => {
    const service = vi.fn().mockRejectedValue(new Error("ACCOUNT_NOT_FOUND"));

    await expect(
      handleGetMyTableReservations(createRequest("missing-account"), service),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("maps a missing member identity to failed-precondition", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("MEMBER_IDENTITY_NOT_FOUND"));

    await expect(
      handleGetMyTableReservations(createRequest("unlinked-member"), service),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("maps unexpected service failures to internal", async () => {
    const service = vi.fn().mockRejectedValue(new Error("UNEXPECTED_FAILURE"));

    await expect(
      handleGetMyTableReservations(createRequest("member-uid"), service),
    ).rejects.toMatchObject({
      code: "internal",
    });
  });
});
