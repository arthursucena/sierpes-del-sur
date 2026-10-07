import {Firestore} from "firebase-admin/firestore";

import {
  defaultMemberProfileVisibility,
  type MemberProfile,
  normalizeMemberProfile,
} from "./memberProfile";

export interface GetMyMemberProfileServiceInput {
  uid: string;
}

export interface MyMemberProfile {
  memberId: string;
  profile: MemberProfile;
}

/**
 * Returns the authenticated member social profile without creating data.
 *
 * @param {Firestore} db Trusted Admin Firestore instance.
 * @param {GetMyMemberProfileServiceInput} input Authenticated identity.
 * @return {Promise<MyMemberProfile>} Member identity and social profile.
 */
export async function getMyMemberProfileService(
  db: Firestore,
  input: GetMyMemberProfileServiceInput,
): Promise<MyMemberProfile> {
  const uid = input.uid.trim();

  if (!uid) {
    throw new Error("UNAUTHENTICATED");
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
  const [memberSnapshot, profileSnapshot] = await Promise.all([
    db.collection("members").doc(memberId).get(),
    db.collection("memberProfiles").doc(memberId).get(),
  ]);

  if (!memberSnapshot.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  if (!profileSnapshot.exists) {
    return {
      memberId,
      profile: {
        publicName: "",
        bio: "",
        favoriteSystems: [],
        visibility: {...defaultMemberProfileVisibility},
      },
    };
  }

  let profile: MemberProfile;

  try {
    profile = normalizeMemberProfile(profileSnapshot.data());
  } catch {
    throw new Error("INVALID_MEMBER_PROFILE_DATA");
  }

  return {
    memberId,
    profile,
  };
}
