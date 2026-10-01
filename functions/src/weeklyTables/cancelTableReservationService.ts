import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  decideReservationCancellation,
} from "./cancelTableReservation";

export interface CancelTableReservationInput {
  reservationId: string;
  adminUid: string;
}

export interface CancelTableReservationResult {
  reservationId: string;
  status: "cancelled";
  changed: boolean;
}

/**
 * Cancels a table reservation through a trusted admin transaction.
 *
 * Cancelling a confirmed reservation releases exactly one confirmed seat.
 * Pending and waitlisted reservations do not affect the seat aggregate.
 * An already cancelled reservation is treated idempotently.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {CancelTableReservationInput} input Trusted cancellation input.
 * @return {Promise<CancelTableReservationResult>} Cancellation result.
 */
export async function cancelTableReservationService(
  db: Firestore,
  input: CancelTableReservationInput,
): Promise<CancelTableReservationResult> {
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
      typeof reservation.weeklyTableId !== "string" ||
      !reservation.weeklyTableId.trim() ||
      !["pending", "confirmed", "waitlisted", "cancelled"].includes(
        reservation.status,
      )
    ) {
      throw new Error("INVALID_RESERVATION");
    }

    const weeklyTableId = reservation.weeklyTableId.trim();
    const weeklyTableRef = db.collection("weeklyTables").doc(weeklyTableId);
    const weeklyTableSnapshot = await transaction.get(weeklyTableRef);

    if (!weeklyTableSnapshot.exists) {
      throw new Error("WEEKLY_TABLE_NOT_FOUND");
    }

    const weeklyTable = weeklyTableSnapshot.data();

    if (!weeklyTable) {
      throw new Error("INVALID_WEEKLY_TABLE");
    }

    const confirmedCountValue = weeklyTable.confirmedCount;
    const confirmedCount =
      confirmedCountValue === undefined ? 0 : confirmedCountValue;

    const decision = decideReservationCancellation(
      {confirmedCount},
      {status: reservation.status},
    );

    if (decision.action === "reuse") {
      return {
        reservationId,
        status: "cancelled",
        changed: false,
      };
    }

    transaction.update(reservationRef, {
      status: "cancelled",
      cancelledAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (decision.nextConfirmedCount !== confirmedCount) {
      transaction.update(weeklyTableRef, {
        confirmedCount: decision.nextConfirmedCount,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return {
      reservationId,
      status: "cancelled",
      changed: true,
    };
  });
}
