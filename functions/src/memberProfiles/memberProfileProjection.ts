import {type MemberProfile} from "./memberProfile";
import {
  type MemberSocialActivityProjection,
  type VisibleEventParticipation,
  type VisibleWeeklyTableAttendance,
} from "./memberSocialActivityProjection";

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
  eventParticipations?: VisibleEventParticipation[];
  weeklyTableAttendances?: VisibleWeeklyTableAttendance[];
}

/**
 * Builds the member-to-member profile projection.
 *
 * Private fields are omitted from the returned object rather than masked.
 *
 * @param {MemberProfileCanonicalIdentity} identity Canonical member identity.
 * @param {MemberProfile} profile Member-controlled social profile.
 * @param {MemberSocialActivityProjection} socialActivity Social activity.
 * @return {VisibleMemberProfile} Server-sanitized member profile.
 */
export function projectVisibleMemberProfile(
  identity: MemberProfileCanonicalIdentity,
  profile: MemberProfile,
  socialActivity?: MemberSocialActivityProjection,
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

  if (
    socialActivity &&
    profile.visibility.eventParticipations === "members"
  ) {
    result.eventParticipations =
      socialActivity.eventParticipations.map((participation) => ({
        ...participation,
        roles: [...participation.roles],
        event: {...participation.event},
      }));
  }

  if (
    socialActivity &&
    profile.visibility.weeklyTableAttendances === "members"
  ) {
    result.weeklyTableAttendances =
      socialActivity.weeklyTableAttendances.map((attendance) => ({
        ...attendance,
        session: {...attendance.session},
      }));
  }

  return result;
}
