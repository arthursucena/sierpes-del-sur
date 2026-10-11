import {Firestore} from "firebase-admin/firestore";
import {
  defaultMemberProfileVisibility,
  normalizeMemberProfile,
} from "../memberProfiles/memberProfile";
import {canViewAvatar} from "./canViewAvatar";
import {resolveAvatarMember} from "./resolveAvatarMember";

export async function authorizeAvatarRead(
  db: Firestore,
  uid: string,
  targetMemberId: string,
): Promise<void> {
  if (
    !targetMemberId ||
    !/^[a-zA-Z0-9_-]+$/.test(targetMemberId)
  ) {
    throw new Error("INVALID_MEMBER_ID");
  }

  const callerMemberId = await resolveAvatarMember(db, uid);

  const target = await db.collection("members")
    .doc(targetMemberId).get();

  if (!target.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  if (callerMemberId === targetMemberId) {
    return;
  }

  if (target.get("status") !== "active") {
    throw new Error("AVATAR_ACCESS_DENIED");
  }

  const profile = await db.collection("memberProfiles")
    .doc(targetMemberId).get();

  const visibility = profile.exists ?
    normalizeMemberProfile(profile.data()).visibility.profile :
    defaultMemberProfileVisibility.profile;

  if (!canViewAvatar(
    callerMemberId,
    targetMemberId,
    visibility,
  )) {
    throw new Error("AVATAR_ACCESS_DENIED");
  }
}
