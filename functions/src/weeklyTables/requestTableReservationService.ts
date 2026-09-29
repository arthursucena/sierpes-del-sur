import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  buildMemberReservationId,
  decideReservationRequest,
  type ActiveReservationStatus,
} from "./requestTableReservation";

export interface RequestTableReservationIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface RequestTableReservationInput {
  weeklyTableId: string;
  identity: RequestTableReservationIdentity;
}

export interface RequestTableReservationResult {
  reservationId: string;
  status: ActiveReservationStatus;
  created: boolean;
}

/**
 * Requests a weekly table reservation using trusted account identity.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {RequestTableReservationInput} input Trusted reservation input.
 * @return {Promise<RequestTableReservationResult>} Reservation result.
 */
export async function requestTableReservationService(
  db: Firestore,
  input: RequestTableReservationInput,
): Promise<RequestTableReservationResult> {
  const weeklyTableId = input.weeklyTableId.trim();

  if (!weeklyTableId) {
    throw new Error("INVALID_WEEKLY_TABLE_ID");
  }

  if (!input.identity.emailVerified) {
    throw new Error("EMAIL_NOT_VERIFIED");
  }

  const accountRef = db.collection("accounts").doc(input.identity.uid);
  const weeklyTableRef = db.collection("weeklyTables").doc(weeklyTableId);

  return db.runTransaction(async (transaction) => {
    const [accountSnapshot, weeklyTableSnapshot] = await Promise.all([
      transaction.get(accountRef),
      transaction.get(weeklyTableRef),
    ]);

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

    if (!weeklyTableSnapshot.exists) {
      throw new Error("WEEKLY_TABLE_NOT_FOUND");
    }

    const weeklyTable = weeklyTableSnapshot.data();

    if (!weeklyTable || weeklyTable.status !== "open") {
      throw new Error("WEEKLY_TABLE_NOT_OPEN");
    }

    const memberId = account.memberId.trim();
    const reservationId = buildMemberReservationId(weeklyTableId, memberId);

    const reservationRef = db
      .collection("tableReservations")
      .doc(reservationId);

    const reservationSnapshot = await transaction.get(reservationRef);

    const existingReservation = reservationSnapshot.exists ?
      reservationSnapshot.data() :
      null;

    if (
      existingReservation &&
      ![
        "pending",
        "confirmed",
        "waitlisted",
        "cancelled",
      ].includes(existingReservation.status)
    ) {
      throw new Error("INVALID_EXISTING_RESERVATION");
    }

    const decision = decideReservationRequest(
      existingReservation ?
        {
          status: existingReservation.status as
            ActiveReservationStatus | "cancelled",
        } :
        null,
    );

    if (decision.action === "reuse") {
      return {
        reservationId,
        status: decision.status,
        created: false,
      };
    }

    transaction.set(
      reservationRef,
      {
        weeklyTableId,
        requester: {
          type: "member",
          memberId,
        },
        status: "pending",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      {merge: false},
    );

    return {
      reservationId,
      status: "pending",
      created: true,
    };
  });
}
