import {Firestore} from "firebase-admin/firestore";

import {
  readMemberActivityProjection,
} from "../memberActivity/readMemberActivityProjection";
import {
  type MemberLegajoProjection,
  type ProjectedEventParticipation,
  type ProjectedWeeklyTableReservation,
} from "./projectMemberLegajo";

export interface MemberLegajo {
  memberId: string;
  displayName: string;
  email: string;
  status: "active" | "inactive";
  joinedAt: string;
  eventParticipations: ProjectedEventParticipation[];
  weeklyTableReservations: ProjectedWeeklyTableReservation[];
  weeklyTableAttendances:
    MemberLegajoProjection["weeklyTableAttendances"];
}

export interface GetMemberLegajoServiceInput {
  adminUid: string;
  memberId: string;
}

/**
 * Requires a non-empty stored string.
 *
 * @param {unknown} value Stored value.
 * @param {string} errorCode Domain error code.
 * @return {string} Normalized string.
 */
function requireString(value: unknown, errorCode: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(errorCode);
  }

  return value.trim();
}

export async function getMemberLegajoService(
  db: Firestore,
  input: GetMemberLegajoServiceInput,
): Promise<MemberLegajo> {
  const adminUid = input.adminUid.trim();
  const memberId = input.memberId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!memberId) {
    throw new Error("INVALID_MEMBER_ID");
  }

  const [accountSnapshot, memberSnapshot] = await Promise.all([
    db.collection("accounts").doc(adminUid).get(),
    db.collection("members").doc(memberId).get(),
  ]);

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  if (accountSnapshot.get("role") !== "admin") {
    throw new Error("ADMIN_REQUIRED");
  }

  if (!memberSnapshot.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  const displayName = requireString(
    memberSnapshot.get("displayName"),
    "INVALID_MEMBER_DATA",
  );
  const email = requireString(
    memberSnapshot.get("email"),
    "INVALID_MEMBER_DATA",
  );
  const joinedAt = requireString(
    memberSnapshot.get("joinedAt"),
    "INVALID_MEMBER_DATA",
  );
  const status = memberSnapshot.get("status");

  if (status !== "active" && status !== "inactive") {
    throw new Error("INVALID_MEMBER_DATA");
  }

  const projection = await readMemberActivityProjection(
    db,
    memberId,
  );

  return {
    memberId,
    displayName,
    email,
    status,
    joinedAt,
    ...projection,
  };
}
