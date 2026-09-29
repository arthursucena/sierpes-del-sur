import {CallableRequest} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleConfirmTableReservation,
} from "../../src/weeklyTables/confirmTableReservationCallable";

/**
 * Creates the minimum callable request required by boundary tests.
 *
 * @param {Partial<CallableRequest<Record<string, unknown>>>} overrides
 * Request overrides.
 * @return {CallableRequest<Record<string, unknown>>}
 * Callable request fixture.
 */
function createRequest(
  overrides: Partial<
    CallableRequest<Record<string, unknown>>
  > = {},
): CallableRequest<
  Record<string, unknown>
> {
  return {
    data: {},
    rawRequest: {} as CallableRequest<Record<string, unknown>>["rawRequest"],
    acceptsStreaming: false,
    ...overrides,
  };
}

/**
 * Creates an authenticated callable request.
 *
 * @param {Record<string, unknown>} data Caller-controlled request data.
 * @return {CallableRequest<unknown>} Authenticated request fixture.
 */
function createAuthenticatedRequest(
  data: Record<string, unknown>,
): CallableRequest<Record<string, unknown>> {
  return createRequest({
    data,
    auth: {
      uid: "trusted-admin-uid",
      token: {},
    } as CallableRequest<Record<string, unknown>>["auth"],
  });
}

describe("confirmTableReservation callable boundary", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleConfirmTableReservation(createRequest(), service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects a missing reservation ID", async () => {
    const service = vi.fn();

    await expect(
      handleConfirmTableReservation(
        createAuthenticatedRequest({}),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it(
    "uses authenticated uid and ignores caller-controlled authority",
    async () => {
      const service = vi.fn().mockResolvedValue({
        reservationId: "reservation-1",
        status: "confirmed",
        changed: true,
      });

      const request = createAuthenticatedRequest({
        reservationId: " reservation-1 ",
        adminUid: "attacker-uid",
        role: "admin",
        status: "confirmed",
        confirmedCount: 999,
        memberId: "attacker-member",
      });

      await expect(
        handleConfirmTableReservation(request, service),
      ).resolves.toEqual({
        reservationId: "reservation-1",
        status: "confirmed",
        changed: true,
      });

      expect(service).toHaveBeenCalledOnce();
      expect(service).toHaveBeenCalledWith({
        reservationId: "reservation-1",
        adminUid: "trusted-admin-uid",
      });
    },
  );

  it("maps a non-admin account to permission-denied", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("ADMIN_REQUIRED"));

    await expect(
      handleConfirmTableReservation(
        createAuthenticatedRequest({
          reservationId: "reservation-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps a full table to resource-exhausted", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("WEEKLY_TABLE_FULL"));

    await expect(
      handleConfirmTableReservation(
        createAuthenticatedRequest({
          reservationId: "reservation-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "resource-exhausted",
    });
  });

  it("maps a cancelled reservation to failed-precondition", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("RESERVATION_NOT_CONFIRMABLE"));

    await expect(
      handleConfirmTableReservation(
        createAuthenticatedRequest({
          reservationId: "reservation-1",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });
  });

  it("maps a missing reservation to not-found", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("RESERVATION_NOT_FOUND"));

    await expect(
      handleConfirmTableReservation(
        createAuthenticatedRequest({
          reservationId: "missing-reservation",
        }),
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });
});
