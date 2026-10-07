import type {
  MemberParticipationRole,
} from "./recordMemberParticipation";

export type MemberParticipationRecordingDecision =
  | {
    action: "create";
  }
  | {
    action: "update";
  }
  | {
    action: "reuse";
  };

function haveSameRoles(
  currentRoles: MemberParticipationRole[],
  requestedRoles: MemberParticipationRole[],
): boolean {
  if (currentRoles.length !== requestedRoles.length) {
    return false;
  }

  const currentSet = new Set(currentRoles);

  return requestedRoles.every((role) => currentSet.has(role));
}

export function decideMemberParticipationRecording(
  existingRoles: MemberParticipationRole[] | null,
  requestedRoles: MemberParticipationRole[],
): MemberParticipationRecordingDecision {
  if (existingRoles === null) {
    return {action: "create"};
  }

  if (haveSameRoles(existingRoles, requestedRoles)) {
    return {action: "reuse"};
  }

  return {action: "update"};
}
