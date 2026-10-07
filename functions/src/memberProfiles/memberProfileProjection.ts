import {type MemberProfile} from "./memberProfile";

export interface MemberProfileCanonicalIdentity {
  memberId: string;
  displayName: string;
  email: string;
  status: "active" | "inactive";
  joinedAt: string;
}

export interface VisibleMemberProfile {
  memberId: string;
  displayName: string;
  publicName?: string;
  bio?: string;
  favoriteSystems?: string[];
  email?: string;
  status?: "active" | "inactive";
  joinedAt?: string;
}

/**
 * Builds the member-to-member profile projection.
 *
 * Private fields are omitted from the returned object rather than masked.
 *
 * @param {MemberProfileCanonicalIdentity} identity Canonical member identity.
 * @param {MemberProfile} profile Member-controlled social profile.
 * @return {VisibleMemberProfile} Server-sanitized member profile.
 */
export function projectVisibleMemberProfile(
  identity: MemberProfileCanonicalIdentity,
  profile: MemberProfile,
): VisibleMemberProfile {
  const result: VisibleMemberProfile = {
    memberId: identity.memberId,
    displayName: identity.displayName,
  };

  if (profile.visibility.profile === "private") {
    return result;
  }

  result.publicName = profile.publicName;
  result.bio = profile.bio;
  result.favoriteSystems = [...profile.favoriteSystems];

  if (profile.visibility.email === "members") {
    result.email = identity.email;
  }

  if (profile.visibility.memberStatus === "members") {
    result.status = identity.status;
  }

  if (profile.visibility.joinedAt === "members") {
    result.joinedAt = identity.joinedAt;
  }

  return result;
}
