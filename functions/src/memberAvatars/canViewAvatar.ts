import {MemberProfileVisibility} from
  "../memberProfiles/memberProfile";

export function canViewAvatar(
  callerMemberId: string,
  targetMemberId: string,
  visibility: MemberProfileVisibility,
): boolean {
  if (!callerMemberId || !targetMemberId) {
    return false;
  }

  if (callerMemberId === targetMemberId) {
    return true;
  }

  return visibility === "members";
}
