export const MEMBER_PROFILE_PUBLIC_NAME_MAX_LENGTH = 80;
export const MEMBER_PROFILE_BIO_MAX_LENGTH = 1000;
export const MEMBER_PROFILE_FAVORITE_SYSTEM_MAX_LENGTH = 80;
export const MEMBER_PROFILE_FAVORITE_SYSTEMS_MAX_COUNT = 20;

export type MemberProfileVisibility = "members" | "private";

export interface MemberProfileVisibilityPolicy {
  profile: MemberProfileVisibility;
  email: MemberProfileVisibility;
  memberStatus: MemberProfileVisibility;
  joinedAt: MemberProfileVisibility;
  activity: MemberProfileVisibility;
  eventParticipations: MemberProfileVisibility;
  weeklyTableAttendances: MemberProfileVisibility;
}

export interface MemberProfile {
  publicName: string;
  bio: string;
  favoriteSystems: string[];
  visibility: MemberProfileVisibilityPolicy;
}

export const defaultMemberProfileVisibility: MemberProfileVisibilityPolicy = {
  profile: "members",
  email: "private",
  memberStatus: "private",
  joinedAt: "private",
  activity: "private",
  eventParticipations: "private",
  weeklyTableAttendances: "private",
};

/**
 * Normalizes a string field.
 *
 * @param {unknown} value Raw field value.
 * @param {string} errorCode Domain error code.
 * @return {string} Normalized string.
 */
function requireString(value: unknown, errorCode: string): string {
  if (typeof value !== "string") {
    throw new Error(errorCode);
  }

  return value.trim();
}

/**
 * Validates a profile visibility value.
 *
 * @param {unknown} value Raw visibility value.
 * @param {string} errorCode Domain error code.
 * @return {MemberProfileVisibility} Valid visibility.
 */
function requireVisibility(
  value: unknown,
  errorCode: string,
): MemberProfileVisibility {
  if (value !== "members" && value !== "private") {
    throw new Error(errorCode);
  }

  return value;
}

/**
 * Normalizes the member favorite systems.
 *
 * @param {unknown} value Raw favorite systems.
 * @return {string[]} Unique normalized systems.
 */
function normalizeFavoriteSystems(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length > MEMBER_PROFILE_FAVORITE_SYSTEMS_MAX_COUNT
  ) {
    throw new Error("INVALID_FAVORITE_SYSTEMS");
  }

  const normalized = value.map((system) => {
    const result = requireString(system, "INVALID_FAVORITE_SYSTEMS");

    if (
      !result ||
      result.length > MEMBER_PROFILE_FAVORITE_SYSTEM_MAX_LENGTH
    ) {
      throw new Error("INVALID_FAVORITE_SYSTEMS");
    }

    return result;
  });

  return [...new Set(normalized)];
}

/**
 * Requires an object to contain exactly the allowed keys.
 *
 * @param {Record<string, unknown>} value Object to validate.
 * @param {string[]} allowedKeys Exact allowed keys.
 * @param {string} errorCode Domain error code.
 * @return {void}
 */
function requireExactKeys(
  value: Record<string, unknown>,
  allowedKeys: string[],
  errorCode: string,
): void {
  const actualKeys = Object.keys(value).sort();
  const expectedKeys = [...allowedKeys].sort();

  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    throw new Error(errorCode);
  }
}

/**
 * Validates and normalizes a member social profile.
 *
 * @param {unknown} value Raw member profile.
 * @return {MemberProfile} Normalized member profile.
 */
export function normalizeMemberProfile(value: unknown): MemberProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("INVALID_MEMBER_PROFILE");
  }

  const candidate = value as Record<string, unknown>;

  requireExactKeys(
    candidate,
    ["publicName", "bio", "favoriteSystems", "visibility"],
    "INVALID_MEMBER_PROFILE",
  );

  const visibilityValue = candidate.visibility;

  if (
    !visibilityValue ||
    typeof visibilityValue !== "object" ||
    Array.isArray(visibilityValue)
  ) {
    throw new Error("INVALID_MEMBER_PROFILE_VISIBILITY");
  }

  const visibility = visibilityValue as Record<string, unknown>;

  requireExactKeys(
    visibility,
    [
      "profile",
      "email",
      "memberStatus",
      "joinedAt",
      "activity",
      "eventParticipations",
      "weeklyTableAttendances",
    ],
    "INVALID_MEMBER_PROFILE_VISIBILITY",
  );

  const publicName = requireString(
    candidate.publicName,
    "INVALID_PUBLIC_NAME",
  );
  const bio = requireString(candidate.bio, "INVALID_BIO");

  if (publicName.length > MEMBER_PROFILE_PUBLIC_NAME_MAX_LENGTH) {
    throw new Error("INVALID_PUBLIC_NAME");
  }

  if (bio.length > MEMBER_PROFILE_BIO_MAX_LENGTH) {
    throw new Error("INVALID_BIO");
  }

  return {
    publicName,
    bio,
    favoriteSystems: normalizeFavoriteSystems(candidate.favoriteSystems),
    visibility: {
      profile: requireVisibility(
        visibility.profile,
        "INVALID_PROFILE_VISIBILITY",
      ),
      email: requireVisibility(
        visibility.email,
        "INVALID_EMAIL_VISIBILITY",
      ),
      memberStatus: requireVisibility(
        visibility.memberStatus,
        "INVALID_MEMBER_STATUS_VISIBILITY",
      ),
      joinedAt: requireVisibility(
        visibility.joinedAt,
        "INVALID_JOINED_AT_VISIBILITY",
      ),
      activity: requireVisibility(
        visibility.activity,
        "INVALID_ACTIVITY_VISIBILITY",
      ),
      eventParticipations: requireVisibility(
        visibility.eventParticipations,
        "INVALID_EVENT_PARTICIPATIONS_VISIBILITY",
      ),
      weeklyTableAttendances: requireVisibility(
        visibility.weeklyTableAttendances,
        "INVALID_WEEKLY_TABLE_ATTENDANCES_VISIBILITY",
      ),
    },
  };
}
