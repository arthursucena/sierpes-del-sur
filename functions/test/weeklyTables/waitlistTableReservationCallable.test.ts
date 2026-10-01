import {CallableRequest, HttpsError} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleWaitlistTableReservation,
} from "../../src/weeklyTables/waitlistTableReservationCallable";
import type {
  WaitlistTableReservationResult,
} from "../../src/weeklyTables/waitlistTableReservationService";

type TestRequest = CallableRequest<{
  reservationId?: unknown;
}>;

/**
 * Creates a minimal callable request for boundary tests.
 *
 * @param {unknown} reservationId Reservation id supplied by the client.
 * @param {string} uid Optional authenticated user id.
 * @return {TestRequest} Callable request fixture.
 */
function createRequest(reservationId: unknown, uid?: string): TestRequest {
  return {
    data: {reservationId},
    auth: uid ?
      {
        uid,
        token: {},
      } :
      undefined,
  } as TestRequest;
}

describe("handleWaitlistTableReservation", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleWaitlistTableReservation(createRequest("reservation-1"), service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects an invalid reservation id", async () => {
    const service = vi.fn();

    await expect(
      handleWaitlistTableReservation(
        createRequest("   ", "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("derives the admin uid from authentication", async () => {
    const result: WaitlistTableReservationResult = {
      reservationId: "reservation-1",
      status: "waitlisted",
      changed: true,
    };

    const service = vi.fn().mockResolvedValue(result);

    await expect(
      handleWaitlistTableReservation(
        createRequest(" reservation-1 ", "admin-uid"),
        service,
      ),
    ).resolves.toEqual(result);

    expect(service).toHaveBeenCalledWith({
      reservationId: "reservation-1",
      adminUid: "admin-uid",
    });
  });

  it("maps authorization failures to permission denied", async () => {
    const service = vi.fn().mockRejectedValue(new Error("ADMIN_REQUIRED"));

    await expect(
      handleWaitlistTableReservation(
        createRequest("reservation-1", "member-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "permission-denied",
    });
  });

  it("maps missing reservations to not found", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("RESERVATION_NOT_FOUND"));

    await expect(
      handleWaitlistTableReservation(
        createRequest("reservation-1", "admin-uid"),
        service,
      ),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("maps invalid transitions to failed precondition", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("RESERVATION_NOT_WAITLISTABLE"));

    try {
      await handleWaitlistTableReservation(
        createRequest("reservation-1", "admin-uid"),
        service,
      );

      throw new Error("Expected callable to reject");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpsError);
      expect(error).toMatchObject({
        code: "failed-precondition",
      });
    }
  });
});
