import {Firestore} from "firebase-admin/firestore";

import {
  readMemberActivityProjection,
} from "../memberActivity/readMemberActivityProjection";

import {
  defaultMemberProfileVisibility,
  type MemberProfile,
  normalizeMemberProfile,
} from "./memberProfile";
import {
  projectVisibleMemberProfile,
  type MemberProfileCanonicalIdentity,
  type VisibleMemberProfile,
} from "./memberProfileProjection";
import {
  projectMemberSocialActivity,
} from "./memberSocialActivityProjection";

export interface GetMemberProfileServiceInput {
  uid: string;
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

/**
 * Reads a member profile for another authenticated club member.
 *
 * The returned object is sanitized server-side according to the target
 * member's visibility policy.
 *
 * @param {Firestore} db Trusted Admin Firestore instance.
 * @param {GetMemberProfileServiceInput} input Caller and target identity.
 * @return {Promise<VisibleMemberProfile>} Sanitized social profile.
 */
export async function getMemberProfileService(
  db: Firestore,
  input: GetMemberProfileServiceInput,
): Promise<VisibleMemberProfile> {
  const uid = input.uid.trim();
  const targetMemberId = input.memberId.trim();

  if (!uid) {
    throw new Error("INVALID_UID");
  }

  if (!targetMemberId) {
    throw new Error("INVALID_MEMBER_ID");
  }

  const accountSnapshot = await db.collection("accounts").doc(uid).get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  const callerMemberIdValue = accountSnapshot.get("memberId");

  if (
    typeof callerMemberIdValue !== "string" ||
    !callerMemberIdValue.trim()
  ) {
    throw new Error("MEMBER_IDENTITY_NOT_FOUND");
  }

  const callerMemberId = callerMemberIdValue.trim();

  const [callerMemberSnapshot, targetMemberSnapshot] = await Promise.all([
    db.collection("members").doc(callerMemberId).get(),
    db.collection("members").doc(targetMemberId).get(),
  ]);

  if (!callerMemberSnapshot.exists) {
    throw new Error("CALLER_MEMBER_NOT_FOUND");
  }

  if (!targetMemberSnapshot.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  const status = targetMemberSnapshot.get("status");

  if (status !== "active" && status !== "inactive") {
    throw new Error("INVALID_MEMBER_DATA");
  }

  const identity: MemberProfileCanonicalIdentity = {
    memberId: targetMemberId,
    displayName: requireString(
      targetMemberSnapshot.get("displayName"),
      "INVALID_MEMBER_DATA",
    ),
    email: requireString(
      targetMemberSnapshot.get("email"),
      "INVALID_MEMBER_DATA",
    ),
    status,
    joinedAt: requireString(
      targetMemberSnapshot.get("joinedAt"),
      "INVALID_MEMBER_DATA",
    ),
  };

  const profileSnapshot = await db
    .collection("memberProfiles")
    .doc(targetMemberId)
    .get();

  let profile: MemberProfile;

  if (!profileSnapshot.exists) {
    profile = {
      publicName: "",
      bio: "",
      favoriteSystems: [],
      visibility: {...defaultMemberProfileVisibility},
    };
  } else {
    try {
      profile = normalizeMemberProfile(profileSnapshot.data());
    } catch {
      throw new Error("INVALID_MEMBER_PROFILE_DATA");
    }
  }

  const shouldReadSocialActivity =
    profile.visibility.profile === "members" &&
    (
      profile.visibility.eventParticipations === "members" ||
      profile.visibility.weeklyTableAttendances === "members"
    );

  if (!shouldReadSocialActivity) {
    return projectVisibleMemberProfile(identity, profile);
  }

  const causalProjection = await readMemberActivityProjection(
    db,
    targetMemberId,
  );

  const socialActivity =
    projectMemberSocialActivity(causalProjection);

  return projectVisibleMemberProfile(
    identity,
    profile,
    socialActivity,
  );
}
