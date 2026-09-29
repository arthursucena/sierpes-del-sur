import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  decideReservationConfirmation,
} from "./confirmTableReservation";

export interface ConfirmTableReservationInput {
  reservationId: string;
  adminUid: string;
}

export interface ConfirmTableReservationResult {
  reservationId: string;
  status: "confirmed";
  changed: boolean;
}

/**
 * Confirms a table reservation through a trusted admin transaction.
 *
 * The transaction owns both the reservation state transition and the
 * confirmed-seat aggregate, preventing capacity from being exceeded when
 * multiple confirmations compete for the final seat.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {ConfirmTableReservationInput} input Trusted confirmation input.
 * @return {Promise<ConfirmTableReservationResult>} Confirmation result.
 */
export async function confirmTableReservationService(
  db: Firestore,
  input: ConfirmTableReservationInput,
): Promise<ConfirmTableReservationResult> {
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

    const accountRole = accountSnapshot.get("role");

    if (accountRole !== "admin") {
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

    if (
      !weeklyTable ||
      !Number.isInteger(weeklyTable.capacity) ||
      weeklyTable.capacity < 1
    ) {
      throw new Error("INVALID_WEEKLY_TABLE");
    }

    const confirmedCountValue = weeklyTable.confirmedCount;
    const confirmedCount =
      confirmedCountValue === undefined ? 0 : confirmedCountValue;

    const decision = decideReservationConfirmation(
      {
        capacity: weeklyTable.capacity,
        confirmedCount,
      },
      {
        status: reservation.status,
      },
    );

    if (decision.action === "reuse") {
      return {
        reservationId,
        status: "confirmed",
        changed: false,
      };
    }

    transaction.update(reservationRef, {
      status: "confirmed",
      confirmedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    transaction.update(weeklyTableRef, {
      confirmedCount: decision.nextConfirmedCount,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      reservationId,
      status: "confirmed",
      changed: true,
    };
  });
}
