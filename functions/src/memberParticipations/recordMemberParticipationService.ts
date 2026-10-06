import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  normalizeMemberParticipation,
  type MemberParticipationRole,
} from "./recordMemberParticipation";

export interface RecordMemberParticipationServiceInput {
  adminUid: string;
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
}

export interface RecordMemberParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
  created: boolean;
}

/**
 * Builds the stable document id for one member participating in one event.
 *
 * @param {string} eventId Event identifier.
 * @param {string} memberId Member identifier.
 * @return {string} Stable participation identifier.
 */
export function buildMemberParticipationId(
  eventId: string,
  memberId: string,
): string {
  return `${eventId}__${memberId}`;
}

/**
 * Records a member participation through a trusted admin transaction.
 *
 * One member has at most one participation document per event. Repeating the
 * same operation updates that participation instead of creating a duplicate.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {RecordMemberParticipationServiceInput} input Trusted input.
 * @return {Promise<RecordMemberParticipationResult>} Participation result.
 */
export async function recordMemberParticipationService(
  db: Firestore,
  input: RecordMemberParticipationServiceInput,
): Promise<RecordMemberParticipationResult> {
  const adminUid = input.adminUid.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  const participation = normalizeMemberParticipation({
    eventId: input.eventId,
    memberId: input.memberId,
    roles: input.roles,
  });

  const accountRef = db.collection("accounts").doc(adminUid);
  const eventRef = db.collection("events").doc(participation.eventId);
  const memberRef = db.collection("members").doc(participation.memberId);
  const participationId = buildMemberParticipationId(
    participation.eventId,
    participation.memberId,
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

    const created = !participationSnapshot.exists;

    transaction.set(
      participationRef,
      {
        memberId: participation.memberId,
        eventId: participation.eventId,
        roles: participation.roles,
        updatedAt: FieldValue.serverTimestamp(),
        ...(created ?
          {createdAt: FieldValue.serverTimestamp()} :
          {}),
      },
      {merge: true},
    );

    return {
      participationId,
      eventId: participation.eventId,
      memberId: participation.memberId,
      roles: participation.roles,
      created,
    };
  });
}
