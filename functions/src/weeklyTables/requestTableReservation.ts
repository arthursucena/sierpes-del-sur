import {
  transitionReservationStatus,
  type ReservationStatus,
} from "./reservationStateMachine";

export type ActiveReservationStatus = Exclude<
  ReservationStatus,
  "cancelled"
>;

export interface ExistingReservation {
  status: ActiveReservationStatus | "cancelled";
}

export type ReservationDecision =
  | {
      action: "create";
      status: "pending";
    }
  | {
      action: "reuse";
      status: ActiveReservationStatus;
    }
  | {
      action: "reopen";
      status: "pending";
    };

/**
 * Normalizes an identifier before using it as part of a document ID.
 *
 * @param {string} value Raw identifier.
 * @return {string} Safe identifier segment.
 */
export function normalizeReservationIdPart(value: string): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error("INVALID_RESERVATION_ID_PART");
  }

  return normalized.replace(/[^a-zA-Z0-9_-]/g, "_");
}

/**
 * Builds the deterministic reservation document ID for a member and table.
 *
 * @param {string} weeklyTableId Weekly table identifier.
 * @param {string} memberId Member identifier.
 * @return {string} Reservation document identifier.
 */
export function buildMemberReservationId(
  weeklyTableId: string,
  memberId: string,
): string {
  return [
    normalizeReservationIdPart(weeklyTableId),
    normalizeReservationIdPart(memberId),
  ].join("__");
}

/**
 * Decides what should happen when a member requests a table reservation.
 *
 * @param {ExistingReservation | null} existing Existing reservation.
 * @return {ReservationDecision} Reservation decision.
 */
export function decideReservationRequest(
  existing: ExistingReservation | null,
): ReservationDecision {
  const previousStatus = existing?.status ?? null;
  const transition = transitionReservationStatus(
    previousStatus,
    "request",
  );

  if (previousStatus === null) {
    return {
      action: "create",
      status: transition.status as "pending",
    };
  }

  if (previousStatus === "cancelled") {
    return {
      action: "reopen",
      status: transition.status as "pending",
    };
  }

  return {
    action: "reuse",
    status: transition.status as ActiveReservationStatus,
  };
}
