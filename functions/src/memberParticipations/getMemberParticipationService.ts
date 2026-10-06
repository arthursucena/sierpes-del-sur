import {Firestore} from "firebase-admin/firestore";

import {buildMemberParticipationId} from "./recordMemberParticipationService";
import {
  isMemberParticipationRole,
  type MemberParticipationRole,
} from "./recordMemberParticipation";

export interface GetMemberParticipationServiceInput {
  adminUid: string;
  eventId: string;
  memberId: string;
}

export interface MemberParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
}

export async function getMemberParticipationService(
  db: Firestore,
  input: GetMemberParticipationServiceInput,
): Promise<MemberParticipationResult | null> {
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

  const accountSnapshot = await db.collection("accounts").doc(adminUid).get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  if (accountSnapshot.get("role") !== "admin") {
    throw new Error("ADMIN_REQUIRED");
  }

  const participationId = buildMemberParticipationId(eventId, memberId);
  const snapshot = await db
    .collection("memberParticipations")
    .doc(participationId)
    .get();

  if (!snapshot.exists) {
    return null;
  }

  const roles = snapshot.get("roles");

  if (
    !Array.isArray(roles) ||
    roles.length === 0 ||
    !roles.every(isMemberParticipationRole)
  ) {
    throw new Error("INVALID_PARTICIPATION_DATA");
  }

  return {
    participationId,
    eventId,
    memberId,
    roles,
  };
}
