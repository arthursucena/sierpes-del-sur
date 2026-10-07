import {Firestore} from "firebase-admin/firestore";

import {
  nextAggregateRevision,
} from "../memberActivity/aggregateRevision";
import {
  buildEventParticipationActivityEvent,
  buildEventSubjectSnapshot,
} from "../memberActivity/memberActivityEvent";
import {
  writeMemberActivityEvent,
} from "../memberActivity/writeMemberActivityEvent";
import {
  isMemberParticipationRole,
  type MemberParticipationRole,
} from "./recordMemberParticipation";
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
  const participationId = buildMemberParticipationId(eventId, memberId);
  const participationRef = db
    .collection("memberParticipations")
    .doc(participationId);
  const revisionRef = db
    .collection("memberParticipationRevisions")
    .doc(participationId);

  return db.runTransaction(async (transaction) => {
    const [
      accountSnapshot,
      eventSnapshot,
      memberSnapshot,
      participationSnapshot,
      revisionSnapshot,
    ] = await Promise.all([
      transaction.get(accountRef),
      transaction.get(eventRef),
      transaction.get(memberRef),
      transaction.get(participationRef),
      transaction.get(revisionRef),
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

    const event = eventSnapshot.data();

    if (!event) {
      throw new Error("INVALID_EVENT");
    }

    const subjectSnapshot = buildEventSubjectSnapshot({
      title: event.title,
      startsAt: event.startsAt,
      timeZone: event.timeZone,
      ...(event.locationName !== undefined ?
        {locationName: event.locationName} :
        {}),
    });

    if (!participationSnapshot.exists) {
      throw new Error("PARTICIPATION_NOT_FOUND");
    }

    if (
      participationSnapshot.get("eventId") !== eventId ||
      participationSnapshot.get("memberId") !== memberId
    ) {
      throw new Error("PARTICIPATION_MISMATCH");
    }

    const rawRoles = participationSnapshot.get("roles");

    if (
      !Array.isArray(rawRoles) ||
      rawRoles.length === 0 ||
      !rawRoles.every(isMemberParticipationRole)
    ) {
      throw new Error("INVALID_PARTICIPATION");
    }

    const roles: MemberParticipationRole[] = [...new Set(rawRoles)];

    const aggregateRevision = nextAggregateRevision(
      revisionSnapshot.exists ?
        revisionSnapshot.get("revision") :
        undefined,
    );

    transaction.set(revisionRef, {
      revision: aggregateRevision,
    });

    transaction.delete(participationRef);

    writeMemberActivityEvent(
      db,
      transaction,
      buildEventParticipationActivityEvent({
        kind: "event-participation",
        action: "removed",
        memberId,
        eventId,
        participationId,
        roles,
        aggregateRevision,
        actorUid: adminUid,
        subjectSnapshot,
      }),
    );

    return {
      participationId,
      eventId,
      memberId,
      deleted: true,
    };
  });
}
