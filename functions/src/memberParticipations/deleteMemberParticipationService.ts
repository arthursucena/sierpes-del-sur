import {Firestore} from "firebase-admin/firestore";

import {
  buildMemberParticipationId,
} from "./recordMemberParticipationService";

export interface DeleteMemberParticipationServiceInput {
  adminUid: string;
  eventId: string;
  memberId: string;
}

export interface DeleteMemberParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  deleted: true;
}

export async function deleteMemberParticipationService(
  db: Firestore,
  input: DeleteMemberParticipationServiceInput,
): Promise<DeleteMemberParticipationResult> {
  const adminUid = input.adminUid.trim();
  const eventId = input.eventId.trim();
  const memberId = input.memberId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!eventId) {
    throw new Error("INVALID_EVENT_ID");
  }

  if (!memberId) {
    throw new Error("INVALID_MEMBER_ID");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const eventRef = db.collection("events").doc(eventId);
  const memberRef = db.collection("members").doc(memberId);

  const participationId = buildMemberParticipationId(
    eventId,
    memberId,
  );

  const participationRef = db
    .collection("memberParticipations")
    .doc(participationId);

  return db.runTransaction(async (transaction) => {
    const [
      accountSnapshot,
      eventSnapshot,
      memberSnapshot,
      participationSnapshot,
    ] = await Promise.all([
      transaction.get(accountRef),
      transaction.get(eventRef),
      transaction.get(memberRef),
      transaction.get(participationRef),
    ]);

    if (!accountSnapshot.exists) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    if (accountSnapshot.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    if (!eventSnapshot.exists) {
      throw new Error("EVENT_NOT_FOUND");
    }

    if (!memberSnapshot.exists) {
      throw new Error("MEMBER_NOT_FOUND");
    }

    if (!participationSnapshot.exists) {
      throw new Error("PARTICIPATION_NOT_FOUND");
    }

    if (
      participationSnapshot.get("eventId") !== eventId ||
      participationSnapshot.get("memberId") !== memberId
    ) {
      throw new Error("PARTICIPATION_MISMATCH");
    }

    transaction.delete(participationRef);

    return {
      participationId,
      eventId,
      memberId,
      deleted: true,
    };
  });
}
