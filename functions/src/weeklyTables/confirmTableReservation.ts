export interface ConfirmableWeeklyTable {
  capacity: number;
  confirmedCount: number;
}

export interface ConfirmableReservation {
  status: "pending" | "confirmed" | "waitlisted" | "cancelled";
}

export type ConfirmationDecision =
  | {
      action: "confirm";
      nextConfirmedCount: number;
    }
  | {
      action: "reuse";
      nextConfirmedCount: number;
    };

/**
 * Decides whether a reservation can be confirmed without exceeding capacity.
 *
 * @param {ConfirmableWeeklyTable} table Weekly table capacity state.
 * @param {ConfirmableReservation} reservation Reservation to confirm.
 * @return {ConfirmationDecision} Trusted confirmation decision.
 */
export function decideReservationConfirmation(
  table: ConfirmableWeeklyTable,
  reservation: ConfirmableReservation,
): ConfirmationDecision {
  if (
    !Number.isInteger(table.capacity) ||
    table.capacity < 1 ||
    !Number.isInteger(table.confirmedCount) ||
    table.confirmedCount < 0 ||
    table.confirmedCount > table.capacity
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_CAPACITY_STATE");
  }

  if (reservation.status === "confirmed") {
    return {
      action: "reuse",
      nextConfirmedCount: table.confirmedCount,
    };
  }

  if (
    reservation.status !== "pending" &&
    reservation.status !== "waitlisted"
  ) {
    throw new Error("RESERVATION_NOT_CONFIRMABLE");
  }

  if (table.confirmedCount >= table.capacity) {
    throw new Error("WEEKLY_TABLE_FULL");
  }

  return {
    action: "confirm",
    nextConfirmedCount: table.confirmedCount + 1,
  };
}
