import {type MemberProfile} from "./memberProfile";

export interface MemberDirectoryEntry {
  memberId: string;
  displayName: string;
  publicName?: string;
  bio?: string;
  favoriteSystems?: string[];
}

/**
 * Builds the minimal member directory projection.
 *
 * @param {string} memberId Canonical member id.
 * @param {string} displayName Canonical institutional display name.
 * @param {MemberProfile} profile Member-controlled social profile.
 * @return {MemberDirectoryEntry} Sanitized directory entry.
 */
export function projectMemberDirectoryEntry(
  memberId: string,
  displayName: string,
  profile: MemberProfile,
): MemberDirectoryEntry {
  const result: MemberDirectoryEntry = {
    memberId,
    displayName,
  };

  if (profile.visibility.profile === "private") {
    return result;
  }

  result.publicName = profile.publicName;
  result.bio = profile.bio;
  result.favoriteSystems = [...profile.favoriteSystems];

  return result;
}
