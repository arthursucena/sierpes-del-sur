import {Firestore} from "firebase-admin/firestore";

import {
  isMemberParticipationRole,
  type MemberParticipationRole,
} from "./recordMemberParticipation";

export interface ListEventParticipationsServiceInput {
  adminUid: string;
  eventId: string;
}

export interface EventParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
}

export async function listEventParticipationsService(
  db: Firestore,
  input: ListEventParticipationsServiceInput,
): Promise<EventParticipationResult[]> {
  const adminUid = input.adminUid.trim();
  const eventId = input.eventId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!eventId) {
    throw new Error("INVALID_EVENT_ID");
  }

  const accountSnapshot = await db
    .collection("accounts")
    .doc(adminUid)
    .get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  if (accountSnapshot.get("role") !== "admin") {
    throw new Error("ADMIN_REQUIRED");
  }

  const snapshot = await db
    .collection("memberParticipations")
    .where("eventId", "==", eventId)
    .get();

  return snapshot.docs.map((document) => {
    const memberId = document.get("memberId");
    const roles = document.get("roles");

    if (
      typeof memberId !== "string" ||
      !memberId.trim() ||
      !Array.isArray(roles) ||
      roles.length === 0 ||
      !roles.every(isMemberParticipationRole)
    ) {
      throw new Error("INVALID_PARTICIPATION_DATA");
    }

    return {
      participationId: document.id,
      eventId,
      memberId: memberId.trim(),
      roles,
    };
  });
}
