import {
  transitionReservationStatus,
  type ReservationStatus,
} from "./reservationStateMachine";

export interface CancellableWeeklyTable {
  confirmedCount: number;
}

export interface CancellableReservation {
  status: ReservationStatus;
}

export type CancellationDecision =
  | {
      action: "cancel";
      nextConfirmedCount: number;
    }
  | {
      action: "reuse";
      nextConfirmedCount: number;
    };

/**
 * Decides how cancelling a reservation affects the confirmed-seat aggregate.
 *
 * Cancelling a confirmed reservation releases exactly one seat. Pending and
 * waitlisted reservations do not consume capacity. An already cancelled
 * reservation is treated idempotently.
 *
 * @param {CancellableWeeklyTable} table Weekly table occupancy state.
 * @param {CancellableReservation} reservation Reservation to cancel.
 * @return {CancellationDecision} Trusted cancellation decision.
 */
export function decideReservationCancellation(
  table: CancellableWeeklyTable,
  reservation: CancellableReservation,
): CancellationDecision {
  if (!Number.isInteger(table.confirmedCount) || table.confirmedCount < 0) {
    throw new Error("INVALID_WEEKLY_TABLE_CONFIRMED_COUNT");
  }

  const transition = transitionReservationStatus(
    reservation.status,
    "cancel",
  );

  if (!transition.changed) {
    return {
      action: "reuse",
      nextConfirmedCount: table.confirmedCount,
    };
  }

  if (reservation.status === "confirmed") {
    if (table.confirmedCount === 0) {
      throw new Error("INVALID_WEEKLY_TABLE_CONFIRMED_COUNT");
    }

    return {
      action: "cancel",
      nextConfirmedCount: table.confirmedCount - 1,
    };
  }

  return {
    action: "cancel",
    nextConfirmedCount: table.confirmedCount,
  };
}
