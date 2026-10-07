import {Firestore} from "firebase-admin/firestore";

import {
  defaultMemberProfileVisibility,
  type MemberProfile,
  normalizeMemberProfile,
} from "./memberProfile";
import {
  type MemberDirectoryEntry,
  projectMemberDirectoryEntry,
} from "./memberDirectoryProjection";

export interface ListMemberProfilesServiceInput {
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
 * Lists the private club member directory.
 *
 * Only active canonical members are listed. Social profile data is projected
 * server-side according to each member's profile visibility.
 *
 * @param {Firestore} db Trusted Admin Firestore instance.
 * @param {ListMemberProfilesServiceInput} input Authenticated caller identity.
 * @return {Promise<MemberDirectoryEntry[]>} Sanitized member directory.
 */
export async function listMemberProfilesService(
  db: Firestore,
  input: ListMemberProfilesServiceInput,
): Promise<MemberDirectoryEntry[]> {
  const uid = input.uid.trim();

  if (!uid) {
    throw new Error("INVALID_UID");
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

  const callerMemberId = memberIdValue.trim();
  const callerMemberSnapshot = await db
    .collection("members")
    .doc(callerMemberId)
    .get();

  if (!callerMemberSnapshot.exists) {
    throw new Error("CALLER_MEMBER_NOT_FOUND");
  }

  const [membersSnapshot, profilesSnapshot] = await Promise.all([
    db.collection("members").where("status", "==", "active").get(),
    db.collection("memberProfiles").get(),
  ]);

  const profilesByMemberId = new Map(
    profilesSnapshot.docs.map((document) => [
      document.id,
      document.data(),
    ]),
  );

  const entries = membersSnapshot.docs.map((document) => {
    const displayName = requireString(
      document.get("displayName"),
      "INVALID_MEMBER_DATA",
    );

    const rawProfile = profilesByMemberId.get(document.id);
    let profile: MemberProfile;

    if (rawProfile === undefined) {
      profile = {
        publicName: "",
        bio: "",
        favoriteSystems: [],
        visibility: {...defaultMemberProfileVisibility},
      };
    } else {
      try {
        profile = normalizeMemberProfile(rawProfile);
      } catch {
        throw new Error("INVALID_MEMBER_PROFILE_DATA");
      }
    }

    return projectMemberDirectoryEntry(
      document.id,
      displayName,
      profile,
    );
  });

  return entries.sort((left, right) => {
    const byName = left.displayName.localeCompare(
      right.displayName,
      "es",
      {sensitivity: "base"},
    );

    if (byName !== 0) {
      return byName;
    }

    return left.memberId.localeCompare(right.memberId);
  });
}
