import { httpsCallable } from '../../../services/firebase/callable';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type { ClubRole } from '../types/member';

interface RecordMemberParticipationData {
  eventId: string;
  memberId: string;
  roles: ClubRole[];
}

export interface RecordMemberParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  roles: ClubRole[];
  created: boolean;
}

const recordMemberParticipationCallable = httpsCallable<
  RecordMemberParticipationData,
  unknown
>(firebaseFunctions, 'recordMemberParticipation');


interface GetMemberParticipationData {
  eventId: string;
  memberId: string;
}

export interface MemberParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  roles: ClubRole[];
}

const getMemberParticipationCallable = httpsCallable<
  GetMemberParticipationData,
  unknown
>(firebaseFunctions, 'getMemberParticipation');

interface ListEventParticipationsData {
  eventId: string;
}

export interface EventParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  roles: ClubRole[];
}

const listEventParticipationsCallable = httpsCallable<
  ListEventParticipationsData,
  unknown
>(firebaseFunctions, 'listEventParticipations');

interface DeleteMemberParticipationData {
  eventId: string;
  memberId: string;
}

interface DeleteMemberParticipationResult {
  participationId: string;
  eventId: string;
  memberId: string;
  deleted: true;
}

const deleteMemberParticipationCallable = httpsCallable<
  DeleteMemberParticipationData,
  unknown
>(firebaseFunctions, 'deleteMemberParticipation');

function isClubRole(value: unknown): value is ClubRole {
  return (
    value === 'member' ||
    value === 'player' ||
    value === 'game-master' ||
    value === 'assistant' ||
    value === 'staff' ||
    value === 'stand' ||
    value === 'guest-club'
  );
}

function parseRecordMemberParticipationResult(
  value: unknown,
): RecordMemberParticipationResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected member participation response');
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.participationId !== 'string' ||
    !candidate.participationId.trim() ||
    typeof candidate.eventId !== 'string' ||
    !candidate.eventId.trim() ||
    typeof candidate.memberId !== 'string' ||
    !candidate.memberId.trim() ||
    !Array.isArray(candidate.roles) ||
    candidate.roles.length === 0 ||
    !candidate.roles.every(isClubRole) ||
    typeof candidate.created !== 'boolean'
  ) {
    throw new Error('Unexpected member participation response');
  }

  return {
    participationId: candidate.participationId.trim(),
    eventId: candidate.eventId.trim(),
    memberId: candidate.memberId.trim(),
    roles: candidate.roles,
    created: candidate.created,
  };
}

export async function recordMemberParticipation(
  eventId: string,
  memberId: string,
  roles: ClubRole[],
): Promise<RecordMemberParticipationResult> {
  const normalizedEventId = eventId.trim();
  const normalizedMemberId = memberId.trim();

  if (!normalizedEventId) {
    throw new Error('Event ID is required');
  }

  if (!normalizedMemberId) {
    throw new Error('Member ID is required');
  }

  if (roles.length === 0 || !roles.every(isClubRole)) {
    throw new Error('At least one valid participation role is required');
  }

  const result = await recordMemberParticipationCallable({
    eventId: normalizedEventId,
    memberId: normalizedMemberId,
    roles: [...new Set(roles)],
  });

  return parseRecordMemberParticipationResult(result.data);
}

export async function getMemberParticipation(
  eventId: string,
  memberId: string,
): Promise<MemberParticipationResult | null> {
  const normalizedEventId = eventId.trim();
  const normalizedMemberId = memberId.trim();

  if (!normalizedEventId || !normalizedMemberId) {
    throw new Error('Event ID and member ID are required');
  }

  const result = await getMemberParticipationCallable({
    eventId: normalizedEventId,
    memberId: normalizedMemberId,
  });

  if (result.data === null) {
    return null;
  }

  if (!result.data || typeof result.data !== 'object') {
    throw new Error('Unexpected member participation response');
  }

  const candidate = result.data as Record<string, unknown>;

  if (
    typeof candidate.participationId !== 'string' ||
    !candidate.participationId.trim() ||
    typeof candidate.eventId !== 'string' ||
    !candidate.eventId.trim() ||
    typeof candidate.memberId !== 'string' ||
    !candidate.memberId.trim() ||
    !Array.isArray(candidate.roles) ||
    candidate.roles.length === 0 ||
    !candidate.roles.every(isClubRole)
  ) {
    throw new Error('Unexpected member participation response');
  }

  return {
    participationId: candidate.participationId.trim(),
    eventId: candidate.eventId.trim(),
    memberId: candidate.memberId.trim(),
    roles: candidate.roles,
  };
}

export async function listEventParticipations(
  eventId: string,
): Promise<EventParticipationResult[]> {
  const normalizedEventId = eventId.trim();

  if (!normalizedEventId) {
    throw new Error('Event ID is required');
  }

  const result = await listEventParticipationsCallable({
    eventId: normalizedEventId,
  });

  if (!Array.isArray(result.data)) {
    throw new Error('Unexpected event participations response');
  }

  return result.data.map((value) => {
    if (!value || typeof value !== 'object') {
      throw new Error('Unexpected event participation response');
    }

    const candidate = value as Record<string, unknown>;

    if (
      typeof candidate.participationId !== 'string' ||
      !candidate.participationId.trim() ||
      typeof candidate.eventId !== 'string' ||
      !candidate.eventId.trim() ||
      typeof candidate.memberId !== 'string' ||
      !candidate.memberId.trim() ||
      !Array.isArray(candidate.roles) ||
      candidate.roles.length === 0 ||
      !candidate.roles.every(isClubRole)
    ) {
      throw new Error('Unexpected event participation response');
    }

    return {
      participationId: candidate.participationId.trim(),
      eventId: candidate.eventId.trim(),
      memberId: candidate.memberId.trim(),
      roles: candidate.roles,
    };
  });
}

export async function deleteMemberParticipation(
  eventId: string,
  memberId: string,
): Promise<DeleteMemberParticipationResult> {
  const normalizedEventId = eventId.trim();
  const normalizedMemberId = memberId.trim();

  if (!normalizedEventId || !normalizedMemberId) {
    throw new Error('Event ID and member ID are required');
  }

  const result = await deleteMemberParticipationCallable({
    eventId: normalizedEventId,
    memberId: normalizedMemberId,
  });

  if (!result.data || typeof result.data !== 'object') {
    throw new Error('Unexpected delete participation response');
  }

  const candidate = result.data as Record<string, unknown>;

  if (
    typeof candidate.participationId !== 'string' ||
    !candidate.participationId.trim() ||
    typeof candidate.eventId !== 'string' ||
    !candidate.eventId.trim() ||
    typeof candidate.memberId !== 'string' ||
    !candidate.memberId.trim() ||
    candidate.deleted !== true
  ) {
    throw new Error('Unexpected delete participation response');
  }

  return {
    participationId: candidate.participationId.trim(),
    eventId: candidate.eventId.trim(),
    memberId: candidate.memberId.trim(),
    deleted: true,
  };
}
