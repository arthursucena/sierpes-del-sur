import {describe, expect, it} from "vitest";

import {
  decideReservationWaitlist,
} from "../../src/weeklyTables/waitlistTableReservation";

describe("decideReservationWaitlist", () => {
  it("moves a pending reservation to the waiting list", () => {
    expect(
      decideReservationWaitlist({
        status: "pending",
      }),
    ).toEqual({
      action: "waitlist",
    });
  });

  it("is idempotent for an already waitlisted reservation", () => {
    expect(
      decideReservationWaitlist({
        status: "waitlisted",
      }),
    ).toEqual({
      action: "reuse",
    });
  });

  it("does not waitlist a confirmed reservation", () => {
    expect(() =>
      decideReservationWaitlist({
        status: "confirmed",
      }),
    ).toThrow("RESERVATION_NOT_WAITLISTABLE");
  });

  it("does not waitlist a cancelled reservation", () => {
    expect(() =>
      decideReservationWaitlist({
        status: "cancelled",
      }),
    ).toThrow("RESERVATION_NOT_WAITLISTABLE");
  });
});
