export interface WaitlistableReservation {
  status: "pending" | "confirmed" | "waitlisted" | "cancelled";
}

export type WaitlistDecision =
  | {
      action: "waitlist";
    }
  | {
      action: "reuse";
    };

/**
 * Decides whether a table reservation can move to the waiting list.
 *
 * Only pending reservations can enter the waiting list. An already
 * waitlisted reservation is treated idempotently.
 *
 * @param {WaitlistableReservation} reservation Reservation to evaluate.
 * @return {WaitlistDecision} Trusted waiting-list decision.
 */
export function decideReservationWaitlist(
  reservation: WaitlistableReservation,
): WaitlistDecision {
  if (reservation.status === "waitlisted") {
    return {
      action: "reuse",
    };
  }

  if (reservation.status !== "pending") {
    throw new Error("RESERVATION_NOT_WAITLISTABLE");
  }

  return {
    action: "waitlist",
  };
}
