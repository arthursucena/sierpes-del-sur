export type MemberStatus = 'active' | 'inactive';

export type ClubRole =
  'member' | 'player' | 'game-master' | 'assistant' | 'staff' | 'stand' | 'guest-club';

export interface Member {
  id: string;
  displayName: string;
  email: string;
  status: MemberStatus;
  joinedAt: string;
  avatarUrl?: string;
}

export interface CreateMemberInput {
  displayName: string;
  email: string;
  status: MemberStatus;
  joinedAt: string;
}

export interface MemberParticipation {
  id: string;
  memberId: string;
  eventId: string;
  roles: ClubRole[];
  checkedInAt?: string;
  attendanceSource?: 'manual' | 'rfid';
}
