import {Firestore} from "firebase-admin/firestore";

import {
  readMemberActivityProjection,
} from "../memberActivity/readMemberActivityProjection";
import type {MemberLegajo} from "./getMemberLegajoService";

export interface GetMyMemberLegajoServiceInput {
  uid: string;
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

/**
 * Returns the authenticated member's institutional legajo.
 *
 * @param {Firestore} db Firestore instance.
 * @param {GetMyMemberLegajoServiceInput} input Authenticated identity.
 * @return {Promise<MemberLegajo>} Member legajo.
 */
export async function getMyMemberLegajoService(
  db: Firestore,
  input: GetMyMemberLegajoServiceInput,
): Promise<MemberLegajo> {
  const uid = input.uid.trim();

  if (!uid) {
    throw new Error("UNAUTHENTICATED");
  }

  const accountSnapshot = await db.collection("accounts").doc(uid).get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  const role = accountSnapshot.get("role");
  const memberId = accountSnapshot.get("memberId");

  if (
    (role !== "member" && role !== "admin") ||
    typeof memberId !== "string" ||
    !memberId.trim()
  ) {
    throw new Error("MEMBER_IDENTITY_REQUIRED");
  }

  const normalizedMemberId = memberId.trim();
  const memberSnapshot = await db
    .collection("members")
    .doc(normalizedMemberId)
    .get();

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
    normalizedMemberId,
  );

  return {
    memberId: normalizedMemberId,
    displayName,
    email,
    status,
    joinedAt,
    ...projection,
  };
}
