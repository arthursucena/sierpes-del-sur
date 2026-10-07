import {
  transitionReservationStatus,
  type ReservationStatus,
} from "./reservationStateMachine";

export interface WaitlistableReservation {
  status: ReservationStatus;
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
  const transition = transitionReservationStatus(
    reservation.status,
    "waitlist",
  );

  return {
    action: transition.changed ? "waitlist" : "reuse",
  };
}
