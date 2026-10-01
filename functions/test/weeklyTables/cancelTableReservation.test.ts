import {describe, expect, it} from "vitest";

import {
  decideReservationCancellation,
} from "../../src/weeklyTables/cancelTableReservation";

describe("decideReservationCancellation", () => {
  it("releases one seat when cancelling a confirmed reservation", () => {
    const decision = decideReservationCancellation(
      {confirmedCount: 3},
      {status: "confirmed"},
    );

    expect(decision).toEqual({
      action: "cancel",
      nextConfirmedCount: 2,
    });
  });

  it.each(["pending", "waitlisted"] as const)(
    "does not change occupancy when cancelling a %s reservation",
    (status) => {
      const decision = decideReservationCancellation(
        {confirmedCount: 3},
        {status},
      );

      expect(decision).toEqual({
        action: "cancel",
        nextConfirmedCount: 3,
      });
    },
  );

  it("is idempotent for an already cancelled reservation", () => {
    const decision = decideReservationCancellation(
      {confirmedCount: 2},
      {status: "cancelled"},
    );

    expect(decision).toEqual({
      action: "reuse",
      nextConfirmedCount: 2,
    });
  });

  it.each([-1, 1.5, Number.NaN])(
    "rejects invalid confirmed counts: %s",
    (confirmedCount) => {
      expect(() =>
        decideReservationCancellation(
          {confirmedCount},
          {status: "pending"},
        ),
      ).toThrow("INVALID_WEEKLY_TABLE_CONFIRMED_COUNT");
    },
  );

  it(
    "rejects cancelling a confirmed reservation when occupancy is zero",
    () => {
      expect(() =>
        decideReservationCancellation(
          {confirmedCount: 0},
          {status: "confirmed"},
        ),
      ).toThrow("INVALID_WEEKLY_TABLE_CONFIRMED_COUNT");
    },
  );
});
