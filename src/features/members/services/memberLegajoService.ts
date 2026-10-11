import { httpsCallable } from 'firebase/functions';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type { ClubRole, MemberStatus } from '../types/member';

export interface MemberLegajoWeeklyTableSubjectSnapshot {
  title: string;
  system: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface MemberLegajoEventSubjectSnapshot {
  title: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface MemberLegajoEventParticipation {
  eventId: string;
  participationId: string;
  roles: ClubRole[];
  subjectSnapshot: MemberLegajoEventSubjectSnapshot;
}

export type MemberLegajoWeeklyTableReservationStatus =
  | 'pending'
  | 'waitlisted'
  | 'confirmed';

export interface MemberLegajoWeeklyTableReservation {
  weeklyTableId: string;
  reservationId: string;
  status: MemberLegajoWeeklyTableReservationStatus;
  subjectSnapshot: MemberLegajoWeeklyTableSubjectSnapshot;
}

export type MemberLegajoWeeklyTableAttendanceSource = 'manual' | 'rfid';

export interface MemberLegajoWeeklyTableAttendanceSubjectSnapshot {
  localDate: string;
  title: string;
  system: string;
  gameMasterName: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface MemberLegajoWeeklyTableAttendance {
  weeklyTableId: string;
  sessionId: string;
  source: MemberLegajoWeeklyTableAttendanceSource;
  subjectSnapshot: MemberLegajoWeeklyTableAttendanceSubjectSnapshot;
}

export interface MemberLegajo {
  memberId: string;
  displayName: string;
  email: string;
  status: MemberStatus;
  joinedAt: string;
  eventParticipations: MemberLegajoEventParticipation[];
  weeklyTableReservations: MemberLegajoWeeklyTableReservation[];
  weeklyTableAttendances: MemberLegajoWeeklyTableAttendance[];
}

interface GetMemberLegajoData {
  memberId: string;
}

interface GetMemberLegajoResult {
  memberId: unknown;
  displayName: unknown;
  email: unknown;
  status: unknown;
  joinedAt: unknown;
  eventParticipations: unknown;
  weeklyTableReservations: unknown;
  weeklyTableAttendances: unknown;
}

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

function isMemberStatus(value: unknown): value is MemberStatus {
  return value === 'active' || value === 'inactive';
}

function isWeeklyTableReservationStatus(
  value: unknown,
): value is MemberLegajoWeeklyTableReservationStatus {
  return (
    value === 'pending' ||
    value === 'waitlisted' ||
    value === 'confirmed'
  );
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid member legajo ${field}`);
  }

  return value.trim();
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  return requireString(value, field);
}

function requireRecord(
  value: unknown,
  field: string,
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Invalid member legajo ${field}`);
  }

  return value as Record<string, unknown>;
}

function requireIsoWeekday(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 7
  ) {
    throw new Error('Invalid member legajo weekly table weekday');
  }

  return value;
}

function parseWeeklyTableSubjectSnapshot(
  value: unknown,
): MemberLegajoWeeklyTableSubjectSnapshot {
  const subject = requireRecord(
    value,
    'weekly table subjectSnapshot',
  );
  const locationName = optionalString(
    subject.locationName,
    'weekly table locationName',
  );

  return {
    title: requireString(subject.title, 'weekly table title'),
    system: requireString(subject.system, 'weekly table system'),
    gameMasterName: requireString(
      subject.gameMasterName,
      'weekly table gameMasterName',
    ),
    weekday: requireIsoWeekday(subject.weekday),
    startsAt: requireString(subject.startsAt, 'weekly table startsAt'),
    timeZone: requireString(subject.timeZone, 'weekly table timeZone'),
    ...(locationName ? { locationName } : {}),
  };
}

function parseEventSubjectSnapshot(
  value: unknown,
): MemberLegajoEventSubjectSnapshot {
  const subject = requireRecord(
    value,
    'event subjectSnapshot',
  );
  const locationName = optionalString(
    subject.locationName,
    'event locationName',
  );

  return {
    title: requireString(subject.title, 'event title'),
    startsAt: requireString(subject.startsAt, 'event startsAt'),
    timeZone: requireString(subject.timeZone, 'event timeZone'),
    ...(locationName ? { locationName } : {}),
  };
}

function parseEventParticipations(
  value: unknown,
): MemberLegajoEventParticipation[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid member legajo eventParticipations');
  }

  return value.map((item) => {
    const record = requireRecord(
      item,
      'event participation',
    );

    if (
      !Array.isArray(record.roles) ||
      record.roles.length === 0 ||
      !record.roles.every(isClubRole)
    ) {
      throw new Error(
        'Invalid member legajo event participation roles',
      );
    }

    return {
      eventId: requireString(record.eventId, 'eventId'),
      participationId: requireString(
        record.participationId,
        'participationId',
      ),
      roles: [...new Set(record.roles)],
      subjectSnapshot: parseEventSubjectSnapshot(
        record.subjectSnapshot,
      ),
    };
  });
}

function parseWeeklyTableReservations(
  value: unknown,
): MemberLegajoWeeklyTableReservation[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid member legajo weeklyTableReservations');
  }

  return value.map((item) => {
    const record = requireRecord(
      item,
      'weekly table reservation',
    );

    if (!isWeeklyTableReservationStatus(record.status)) {
      throw new Error(
        'Invalid member legajo weekly table reservation status',
      );
    }

    return {
      weeklyTableId: requireString(
        record.weeklyTableId,
        'weeklyTableId',
      ),
      reservationId: requireString(
        record.reservationId,
        'reservationId',
      ),
      status: record.status,
      subjectSnapshot: parseWeeklyTableSubjectSnapshot(
        record.subjectSnapshot,
      ),
    };
  });
}

function isWeeklyTableAttendanceSource(
  value: unknown,
): value is MemberLegajoWeeklyTableAttendanceSource {
  return value === 'manual' || value === 'rfid';
}

function parseWeeklyTableAttendanceSubjectSnapshot(
  value: unknown,
): MemberLegajoWeeklyTableAttendanceSubjectSnapshot {
  const subject = requireRecord(
    value,
    'weekly table attendance subjectSnapshot',
  );

  const locationName = optionalString(
    subject.locationName,
    'weekly table attendance locationName',
  );

  return {
    localDate: requireString(
      subject.localDate,
      'weekly table attendance localDate',
    ),
    title: requireString(
      subject.title,
      'weekly table attendance title',
    ),
    system: requireString(
      subject.system,
      'weekly table attendance system',
    ),
    gameMasterName: requireString(
      subject.gameMasterName,
      'weekly table attendance gameMasterName',
    ),
    startsAt: requireString(
      subject.startsAt,
      'weekly table attendance startsAt',
    ),
    timeZone: requireString(
      subject.timeZone,
      'weekly table attendance timeZone',
    ),
    ...(locationName ? { locationName } : {}),
  };
}

function parseWeeklyTableAttendances(
  value: unknown,
): MemberLegajoWeeklyTableAttendance[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid member legajo weeklyTableAttendances');
  }

  return value.map((item) => {
    const record = requireRecord(
      item,
      'weekly table attendance',
    );

    if (!isWeeklyTableAttendanceSource(record.source)) {
      throw new Error(
        'Invalid member legajo weekly table attendance source',
      );
    }

    return {
      weeklyTableId: requireString(
        record.weeklyTableId,
        'weekly table attendance weeklyTableId',
      ),
      sessionId: requireString(
        record.sessionId,
        'weekly table attendance sessionId',
      ),
      source: record.source,
      subjectSnapshot: parseWeeklyTableAttendanceSubjectSnapshot(
        record.subjectSnapshot,
      ),
    };
  });
}

function parseMemberLegajo(
  data: GetMemberLegajoResult,
): MemberLegajo {
  if (!isMemberStatus(data.status)) {
    throw new Error('Invalid member legajo status');
  }

  return {
    memberId: requireString(data.memberId, 'memberId'),
    displayName: requireString(data.displayName, 'displayName'),
    email: requireString(data.email, 'email'),
    status: data.status,
    joinedAt: requireString(data.joinedAt, 'joinedAt'),
    eventParticipations: parseEventParticipations(
      data.eventParticipations,
    ),
    weeklyTableReservations: parseWeeklyTableReservations(
      data.weeklyTableReservations,
    ),
    weeklyTableAttendances: parseWeeklyTableAttendances(
      data.weeklyTableAttendances,
    ),
  };
}

export async function getMyMemberLegajo(): Promise<MemberLegajo> {
  const callable = httpsCallable<void, GetMemberLegajoResult>(
    firebaseFunctions,
    'getMyMemberLegajo',
  );

  const result = await callable();

  return parseMemberLegajo(result.data);
}

export async function getMemberLegajo(
  memberId: string,
): Promise<MemberLegajo> {
  const normalizedMemberId = memberId.trim();

  if (!normalizedMemberId) {
    throw new Error('A memberId is required');
  }

  const callable = httpsCallable<
    GetMemberLegajoData,
    GetMemberLegajoResult
  >(firebaseFunctions, 'getMemberLegajo');

  const result = await callable({
    memberId: normalizedMemberId,
  });

  return parseMemberLegajo(result.data);
}
