import { httpsCallable } from 'firebase/functions';

import { firebaseFunctions } from '../../../services/firebase/functions';

export interface MemberDirectoryEntry {
  memberId: string;
  displayName: string;
  publicName?: string;
  bio?: string;
  favoriteSystems?: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptionalString(
  value: unknown,
  fieldName: string,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new Error(`Invalid member directory ${fieldName}`);
  }

  return value;
}

function parseFavoriteSystems(value: unknown): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error('Invalid member directory favoriteSystems');
  }

  return [...value];
}

function parseMemberDirectoryEntry(value: unknown): MemberDirectoryEntry {
  if (!isRecord(value)) {
    throw new Error('Invalid member directory entry');
  }

  if (typeof value.memberId !== 'string' || value.memberId.length === 0) {
    throw new Error('Invalid member directory memberId');
  }

  if (typeof value.displayName !== 'string' || value.displayName.length === 0) {
    throw new Error('Invalid member directory displayName');
  }

  const publicName = parseOptionalString(value.publicName, 'publicName');
  const bio = parseOptionalString(value.bio, 'bio');
  const favoriteSystems = parseFavoriteSystems(value.favoriteSystems);

  return {
    memberId: value.memberId,
    displayName: value.displayName,
    ...(publicName !== undefined ? { publicName } : {}),
    ...(bio !== undefined ? { bio } : {}),
    ...(favoriteSystems !== undefined ? { favoriteSystems } : {}),
  };
}

function parseMemberDirectory(value: unknown): MemberDirectoryEntry[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid member directory response');
  }

  return value.map(parseMemberDirectoryEntry);
}

const listMemberProfilesCallable = httpsCallable<void, unknown>(
  firebaseFunctions,
  'listMemberProfiles',
);

export async function listMemberProfiles(): Promise<MemberDirectoryEntry[]> {
  const result = await listMemberProfilesCallable();

  return parseMemberDirectory(result.data);
}

export type MemberProfileVisibility = 'members' | 'private';

export interface MemberProfileVisibilityPolicy {
  profile: MemberProfileVisibility;
  email: MemberProfileVisibility;
  memberStatus: MemberProfileVisibility;
  joinedAt: MemberProfileVisibility;
  activity: MemberProfileVisibility;
  eventParticipations: MemberProfileVisibility;
  weeklyTableAttendances: MemberProfileVisibility;
}

export interface MemberSocialProfile {
  publicName: string;
  bio: string;
  favoriteSystems: string[];
  visibility: MemberProfileVisibilityPolicy;
}

export interface MyMemberProfile {
  memberId: string;
  profile: MemberSocialProfile;
}

function parseVisibility(value: unknown): MemberProfileVisibility {
  if (value !== 'members' && value !== 'private') {
    throw new Error('Invalid member profile visibility');
  }

  return value;
}

function parseVisibilityPolicy(value: unknown): MemberProfileVisibilityPolicy {
  if (!isRecord(value)) {
    throw new Error('Invalid member profile visibility policy');
  }

  return {
    profile: parseVisibility(value.profile),
    email: parseVisibility(value.email),
    memberStatus: parseVisibility(value.memberStatus),
    joinedAt: parseVisibility(value.joinedAt),
    activity: parseVisibility(value.activity),
    eventParticipations: parseVisibility(value.eventParticipations),
    weeklyTableAttendances: parseVisibility(value.weeklyTableAttendances),
  };
}

function parseMemberSocialProfile(value: unknown): MemberSocialProfile {
  if (!isRecord(value)) {
    throw new Error('Invalid member social profile');
  }

  if (
    typeof value.publicName !== 'string' ||
    typeof value.bio !== 'string' ||
    !Array.isArray(value.favoriteSystems) ||
    value.favoriteSystems.some((system) => typeof system !== 'string')
  ) {
    throw new Error('Invalid member social profile');
  }

  return {
    publicName: value.publicName,
    bio: value.bio,
    favoriteSystems: [...value.favoriteSystems],
    visibility: parseVisibilityPolicy(value.visibility),
  };
}

function parseMyMemberProfile(value: unknown): MyMemberProfile {
  if (!isRecord(value) || typeof value.memberId !== 'string' || !value.memberId) {
    throw new Error('Invalid own member profile');
  }

  return {
    memberId: value.memberId,
    profile: parseMemberSocialProfile(value.profile),
  };
}

const getMyMemberProfileCallable = httpsCallable<void, unknown>(
  firebaseFunctions,
  'getMyMemberProfile',
);

export async function getMyMemberProfile(): Promise<MyMemberProfile> {
  const result = await getMyMemberProfileCallable();

  return parseMyMemberProfile(result.data);
}


const updateMyMemberProfileCallable = httpsCallable<
  { profile: MemberSocialProfile },
  unknown
>(firebaseFunctions, 'updateMyMemberProfile');

export async function updateMyMemberProfile(
  profile: MemberSocialProfile,
): Promise<MyMemberProfile> {
  const result = await updateMyMemberProfileCallable({ profile });
  return parseMyMemberProfile(result.data);
}
