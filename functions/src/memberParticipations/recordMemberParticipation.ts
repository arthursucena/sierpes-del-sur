export const MEMBER_PARTICIPATION_ROLES = [
  "member",
  "player",
  "game-master",
  "assistant",
  "staff",
  "stand",
  "guest-club",
] as const;

export type MemberParticipationRole =
  typeof MEMBER_PARTICIPATION_ROLES[number];

export interface RecordMemberParticipationInput {
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
}

export interface NormalizedMemberParticipation {
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
}

/**
 * Checks whether a value is a supported participation role.
 *
 * @param {unknown} value Candidate role.
 * @return {boolean} Whether the role belongs to the domain.
 */
export function isMemberParticipationRole(
  value: unknown,
): value is MemberParticipationRole {
  return (
    typeof value === "string" &&
    MEMBER_PARTICIPATION_ROLES.some((role) => role === value)
  );
}

/**
 * Validates and normalizes a member participation.
 *
 * Roles preserve their original order while duplicates are removed.
 *
 * @param {RecordMemberParticipationInput} input Participation input.
 * @return {NormalizedMemberParticipation} Normalized participation.
 */
export function normalizeMemberParticipation(
  input: RecordMemberParticipationInput,
): NormalizedMemberParticipation {
  const eventId = input.eventId.trim();
  const memberId = input.memberId.trim();

  if (!eventId) {
    throw new Error("INVALID_EVENT_ID");
  }

  if (!memberId) {
    throw new Error("INVALID_MEMBER_ID");
  }

  if (
    !Array.isArray(input.roles) ||
    input.roles.length === 0 ||
    !input.roles.every(isMemberParticipationRole)
  ) {
    throw new Error("INVALID_PARTICIPATION_ROLES");
  }

  return {
    eventId,
    memberId,
    roles: [...new Set(input.roles)],
  };
}
