import {Firestore} from "firebase-admin/firestore";

import {
  type MemberProfile,
  normalizeMemberProfile,
} from "./memberProfile";

export interface UpdateMyMemberProfileServiceInput {
  uid: string;
  profile: unknown;
}

export interface UpdateMyMemberProfileResult {
  memberId: string;
  profile: MemberProfile;
}

/**
 * Replaces the authenticated member social profile.
 *
 * The member identity is derived exclusively from the authenticated account.
 * The caller cannot choose which member profile is written.
 *
 * @param {Firestore} db Trusted Admin Firestore instance.
 * @param {UpdateMyMemberProfileServiceInput} input Authenticated update.
 * @return {Promise<UpdateMyMemberProfileResult>} Persisted social profile.
 */
export async function updateMyMemberProfileService(
  db: Firestore,
  input: UpdateMyMemberProfileServiceInput,
): Promise<UpdateMyMemberProfileResult> {
  const uid = input.uid.trim();

  if (!uid) {
    throw new Error("UNAUTHENTICATED");
  }

  let profile: MemberProfile;

  try {
    profile = normalizeMemberProfile(input.profile);
  } catch {
    throw new Error("INVALID_MEMBER_PROFILE");
  }

  const accountSnapshot = await db.collection("accounts").doc(uid).get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  const role = accountSnapshot.get("role");
  const memberIdValue = accountSnapshot.get("memberId");

  if (
    (role !== "member" && role !== "admin") ||
    typeof memberIdValue !== "string" ||
    !memberIdValue.trim()
  ) {
    throw new Error("MEMBER_IDENTITY_REQUIRED");
  }

  const memberId = memberIdValue.trim();
  const memberSnapshot = await db.collection("members").doc(memberId).get();

  if (!memberSnapshot.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  await db.collection("memberProfiles").doc(memberId).set(profile, {merge: true});

  return {
    memberId,
    profile,
  };
}
