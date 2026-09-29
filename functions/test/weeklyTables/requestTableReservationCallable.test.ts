import {CallableRequest} from "firebase-functions/v2/https";
import {describe, expect, it, vi} from "vitest";

import {
  handleRequestTableReservation,
} from "../../src/weeklyTables/requestTableReservationCallable";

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

describe("requestTableReservation callable boundary", () => {
  it("rejects unauthenticated callers", async () => {
    const service = vi.fn();

    await expect(
      handleRequestTableReservation(createRequest(), service),
    ).rejects.toMatchObject({
      code: "unauthenticated",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects callers without a verified email", async () => {
    const service = vi.fn();

    const request = createRequest({
      data: {weeklyTableId: "table-1"},
      auth: {
        uid: "uid-1",
        token: {
          email: "member@example.com",
          email_verified: false,
        },
      } as CallableRequest<Record<string, unknown>>["auth"],
    });

    await expect(
      handleRequestTableReservation(request, service),
    ).rejects.toMatchObject({
      code: "failed-precondition",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("rejects a missing weekly table ID", async () => {
    const service = vi.fn();

    const request = createRequest({
      auth: {
        uid: "uid-1",
        token: {
          email: "member@example.com",
          email_verified: true,
        },
      } as CallableRequest<Record<string, unknown>>["auth"],
    });

    await expect(
      handleRequestTableReservation(request, service),
    ).rejects.toMatchObject({
      code: "invalid-argument",
    });

    expect(service).not.toHaveBeenCalled();
  });

  it("uses member identity exclusively from trusted auth", async () => {
    const service = vi.fn().mockResolvedValue({
      reservationId: "table-1__member-1",
      status: "pending",
      created: true,
    });

    const request = createRequest({
      data: {
        weeklyTableId: "table-1",
        memberId: "attacker-member",
        status: "confirmed",
      },
      auth: {
        uid: "trusted-uid",
        token: {
          email: "trusted@example.com",
          email_verified: true,
        },
      } as CallableRequest<Record<string, unknown>>["auth"],
    });

    await expect(
      handleRequestTableReservation(request, service),
    ).resolves.toEqual({
      reservationId: "table-1__member-1",
      status: "pending",
      created: true,
    });

    expect(service).toHaveBeenCalledOnce();
    expect(service).toHaveBeenCalledWith({
      weeklyTableId: "table-1",
      identity: {
        uid: "trusted-uid",
        email: "trusted@example.com",
        emailVerified: true,
      },
    });
  });

  it("maps a missing weekly table to not-found", async () => {
    const service = vi
      .fn()
      .mockRejectedValue(new Error("WEEKLY_TABLE_NOT_FOUND"));

    const request = createRequest({
      data: {weeklyTableId: "missing-table"},
      auth: {
        uid: "uid-1",
        token: {
          email: "member@example.com",
          email_verified: true,
        },
      } as CallableRequest<Record<string, unknown>>["auth"],
    });

    await expect(
      handleRequestTableReservation(request, service),
    ).rejects.toMatchObject({
      code: "not-found",
    });
  });
});
