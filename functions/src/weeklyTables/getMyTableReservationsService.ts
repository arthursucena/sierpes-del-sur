import {Firestore} from "firebase-admin/firestore";

export type MyTableReservationStatus =
  | "pending"
  | "confirmed"
  | "waitlisted"
  | "cancelled";

export interface MyTableReservation {
  reservationId: string;
  weeklyTableId: string;
  status: MyTableReservationStatus;
}

export interface GetMyTableReservationsInput {
  uid: string;
}

/**
 * Checks whether a stored value is an active reservation status.
 *
 * @param {unknown} value Stored reservation status.
 * @return {boolean} Whether the value is an active reservation status.
 */
function isReservationStatus(
  value: unknown,
): value is MyTableReservationStatus {
  return (
    value === "pending" ||
    value === "confirmed" ||
    value === "waitlisted" ||
    value === "cancelled"
  );
}

/**
 * Returns weekly-table reservations owned by the authenticated member.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {GetMyTableReservationsInput} input Trusted caller identity.
 * @return {Promise<MyTableReservation[]>} Member reservations.
 */
export async function getMyTableReservationsService(
  db: Firestore,
  input: GetMyTableReservationsInput,
): Promise<MyTableReservation[]> {
  const uid = input.uid.trim();

  if (!uid) {
    throw new Error("INVALID_UID");
  }

  const accountSnapshot = await db.collection("accounts").doc(uid).get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  const account = accountSnapshot.data();

  if (
    !account ||
    typeof account.memberId !== "string" ||
    !account.memberId.trim()
  ) {
    throw new Error("MEMBER_IDENTITY_NOT_FOUND");
  }

  const memberId = account.memberId.trim();

  const snapshot = await db
    .collection("tableReservations")
    .where("requester.memberId", "==", memberId)
    .get();

  const reservations: MyTableReservation[] = [];

  for (const document of snapshot.docs) {
    const data = document.data();

    if (
      data.requester?.type !== "member" ||
      data.requester?.memberId !== memberId ||
      typeof data.weeklyTableId !== "string" ||
      !data.weeklyTableId.trim() ||
      !isReservationStatus(data.status)
    ) {
      continue;
    }

    reservations.push({
      reservationId: document.id,
      weeklyTableId: data.weeklyTableId.trim(),
      status: data.status,
    });
  }

  return reservations;
}
