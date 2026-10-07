import {describe, expect, it} from "vitest";

import {
  transitionReservationStatus,
} from "../../src/weeklyTables/reservationStateMachine";

describe("transitionReservationStatus", () => {
  it("creates a pending reservation from absence", () => {
    expect(
      transitionReservationStatus(null, "request"),
    ).toEqual({
      changed: true,
      status: "pending",
    });
  });

  it("reuses an active reservation on repeated request", () => {
    expect(
      transitionReservationStatus("pending", "request"),
    ).toEqual({
      changed: false,
      status: "pending",
    });

    expect(
      transitionReservationStatus("waitlisted", "request"),
    ).toEqual({
      changed: false,
      status: "waitlisted",
    });

    expect(
      transitionReservationStatus("confirmed", "request"),
    ).toEqual({
      changed: false,
      status: "confirmed",
    });
  });

  it("reopens a cancelled reservation", () => {
    expect(
      transitionReservationStatus("cancelled", "request"),
    ).toEqual({
      changed: true,
      status: "pending",
    });
  });

  it("waitlists only a pending reservation", () => {
    expect(
      transitionReservationStatus("pending", "waitlist"),
    ).toEqual({
      changed: true,
      status: "waitlisted",
    });

    expect(
      transitionReservationStatus("waitlisted", "waitlist"),
    ).toEqual({
      changed: false,
      status: "waitlisted",
    });

    expect(() =>
      transitionReservationStatus("confirmed", "waitlist"),
    ).toThrow("RESERVATION_NOT_WAITLISTABLE");

    expect(() =>
      transitionReservationStatus("cancelled", "waitlist"),
    ).toThrow("RESERVATION_NOT_WAITLISTABLE");
  });

  it("confirms pending or waitlisted reservations", () => {
    expect(
      transitionReservationStatus("pending", "confirm"),
    ).toEqual({
      changed: true,
      status: "confirmed",
    });

    expect(
      transitionReservationStatus("waitlisted", "confirm"),
    ).toEqual({
      changed: true,
      status: "confirmed",
    });

    expect(
      transitionReservationStatus("confirmed", "confirm"),
    ).toEqual({
      changed: false,
      status: "confirmed",
    });

    expect(() =>
      transitionReservationStatus("cancelled", "confirm"),
    ).toThrow("RESERVATION_NOT_CONFIRMABLE");
  });

  it("cancels every active reservation and reuses cancelled", () => {
    for (const status of [
      "pending",
      "waitlisted",
      "confirmed",
    ] as const) {
      expect(
        transitionReservationStatus(status, "cancel"),
      ).toEqual({
        changed: true,
        status: "cancelled",
      });
    }

    expect(
      transitionReservationStatus("cancelled", "cancel"),
    ).toEqual({
      changed: false,
      status: "cancelled",
    });
  });

  it("rejects non-request actions when no reservation exists", () => {
    expect(() =>
      transitionReservationStatus(null, "waitlist"),
    ).toThrow("RESERVATION_NOT_FOUND");

    expect(() =>
      transitionReservationStatus(null, "confirm"),
    ).toThrow("RESERVATION_NOT_FOUND");

    expect(() =>
      transitionReservationStatus(null, "cancel"),
    ).toThrow("RESERVATION_NOT_FOUND");
  });
});
