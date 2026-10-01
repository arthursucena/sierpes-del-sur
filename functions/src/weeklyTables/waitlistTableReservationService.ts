import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  decideReservationWaitlist,
} from "./waitlistTableReservation";

export interface WaitlistTableReservationInput {
  reservationId: string;
  adminUid: string;
}

export interface WaitlistTableReservationResult {
  reservationId: string;
  status: "waitlisted";
  changed: boolean;
}

/**
 * Moves a table reservation to the waiting list through a trusted transaction.
 *
 * Administrative authority is revalidated inside the transaction. Moving a
 * reservation to the waiting list does not consume or release a confirmed
 * seat, so the weekly table aggregate is intentionally left unchanged.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {WaitlistTableReservationInput} input Trusted waiting-list input.
 * @return {Promise<WaitlistTableReservationResult>} Waiting-list result.
 */
export async function waitlistTableReservationService(
  db: Firestore,
  input: WaitlistTableReservationInput,
): Promise<WaitlistTableReservationResult> {
  const reservationId = input.reservationId.trim();
  const adminUid = input.adminUid.trim();

  if (!reservationId) {
    throw new Error("INVALID_RESERVATION_ID");
  }

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const reservationRef = db
    .collection("tableReservations")
    .doc(reservationId);

  return db.runTransaction(async (transaction) => {
    const accountSnapshot = await transaction.get(accountRef);

    if (!accountSnapshot.exists) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    if (accountSnapshot.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    const reservationSnapshot = await transaction.get(reservationRef);

    if (!reservationSnapshot.exists) {
      throw new Error("RESERVATION_NOT_FOUND");
    }

    const reservation = reservationSnapshot.data();

    if (
      !reservation ||
      !["pending", "confirmed", "waitlisted", "cancelled"].includes(
        reservation.status,
      )
    ) {
      throw new Error("INVALID_RESERVATION");
    }

    const decision = decideReservationWaitlist({
      status: reservation.status,
    });

    if (decision.action === "reuse") {
      return {
        reservationId,
        status: "waitlisted",
        changed: false,
      };
    }

    transaction.update(reservationRef, {
      status: "waitlisted",
      waitlistedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      reservationId,
      status: "waitlisted",
      changed: true,
    };
  });
}
