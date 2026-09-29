import {describe, expect, it} from "vitest";

import {
  decideReservationConfirmation,
} from "../../src/weeklyTables/confirmTableReservation";

describe("decideReservationConfirmation", () => {
  it("confirms a pending reservation when capacity is available", () => {
    expect(
      decideReservationConfirmation(
        {
          capacity: 5,
          confirmedCount: 3,
        },
        {
          status: "pending",
        },
      ),
    ).toEqual({
      action: "confirm",
      nextConfirmedCount: 4,
    });
  });

  it("confirms a waitlisted reservation when capacity is available", () => {
    expect(
      decideReservationConfirmation(
        {
          capacity: 5,
          confirmedCount: 4,
        },
        {
          status: "waitlisted",
        },
      ),
    ).toEqual({
      action: "confirm",
      nextConfirmedCount: 5,
    });
  });

  it("rejects confirmation when the table is full", () => {
    expect(() =>
      decideReservationConfirmation(
        {
          capacity: 5,
          confirmedCount: 5,
        },
        {
          status: "pending",
        },
      ),
    ).toThrow("WEEKLY_TABLE_FULL");
  });

  it("is idempotent for an already confirmed reservation", () => {
    expect(
      decideReservationConfirmation(
        {
          capacity: 5,
          confirmedCount: 5,
        },
        {
          status: "confirmed",
        },
      ),
    ).toEqual({
      action: "reuse",
      nextConfirmedCount: 5,
    });
  });

  it("does not confirm a cancelled reservation", () => {
    expect(() =>
      decideReservationConfirmation(
        {
          capacity: 5,
          confirmedCount: 2,
        },
        {
          status: "cancelled",
        },
      ),
    ).toThrow("RESERVATION_NOT_CONFIRMABLE");
  });

  it("rejects an inconsistent capacity state", () => {
    expect(() =>
      decideReservationConfirmation(
        {
          capacity: 5,
          confirmedCount: 6,
        },
        {
          status: "pending",
        },
      ),
    ).toThrow("INVALID_WEEKLY_TABLE_CAPACITY_STATE");
  });
});
