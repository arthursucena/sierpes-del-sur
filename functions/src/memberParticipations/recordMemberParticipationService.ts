import {FieldValue, Firestore} from "firebase-admin/firestore";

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
  decideMemberParticipationRecording,
} from "./decideMemberParticipationRecording";
import {
  isMemberParticipationRole,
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

export function buildMemberParticipationId(
  eventId: string,
  memberId: string,
): string {
  return `${eventId}__${memberId}`;
}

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

    let existingRoles: MemberParticipationRole[] | null = null;

    if (participationSnapshot.exists) {
      const rawRoles = participationSnapshot.get("roles");

      if (
        !Array.isArray(rawRoles) ||
        rawRoles.length === 0 ||
        !rawRoles.every(isMemberParticipationRole)
      ) {
        throw new Error("INVALID_PARTICIPATION");
      }

      existingRoles = [...new Set(rawRoles)];
    }

    const decision = decideMemberParticipationRecording(
      existingRoles,
      participation.roles,
    );

    if (decision.action === "reuse") {
      return {
        participationId,
        eventId: participation.eventId,
        memberId: participation.memberId,
        roles: participation.roles,
        created: false,
      };
    }

    const created = decision.action === "create";
    const aggregateRevision = nextAggregateRevision(
      revisionSnapshot.exists ?
        revisionSnapshot.get("revision") :
        undefined,
    );

    transaction.set(revisionRef, {
      revision: aggregateRevision,
    });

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

    writeMemberActivityEvent(
      db,
      transaction,
      buildEventParticipationActivityEvent({
        kind: "event-participation",
        action: created ? "recorded" : "roles-updated",
        memberId: participation.memberId,
        eventId: participation.eventId,
        participationId,
        roles: participation.roles,
        aggregateRevision,
        actorUid: adminUid,
        subjectSnapshot,
      }),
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
