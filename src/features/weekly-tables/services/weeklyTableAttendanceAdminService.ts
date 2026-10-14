import { httpsCallable } from '../../../services/firebase/callable';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type {
  WeeklyTableAttendance,
  WeeklyTableAttendanceSessionSnapshot,
  WeeklyTableAttendanceSource,
  WeeklyTableSessionAttendance,
} from '../types/weeklyTableAttendance';

interface SessionData {
  sessionId: string;
}

interface AttendanceMutationData {
  sessionId: string;
  memberId: string;
}

interface RecordWeeklyTableAttendanceResult {
  attendance: WeeklyTableAttendance;
  created: boolean;
}

interface RemoveWeeklyTableAttendanceResult {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  deleted: true;
}

const listAttendancesCallable = httpsCallable<SessionData, unknown>(
  firebaseFunctions,
  'listWeeklyTableSessionAttendances',
);

const recordAttendanceCallable = httpsCallable<AttendanceMutationData, unknown>(
  firebaseFunctions,
  'recordWeeklyTableAttendance',
);

const removeAttendanceCallable = httpsCallable<AttendanceMutationData, unknown>(
  firebaseFunctions,
  'removeWeeklyTableAttendance',
);

function requireText(value: unknown, context: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Unexpected weekly table attendance ${context}`);
  }

  return value.trim();
}

function parseSource(value: unknown): WeeklyTableAttendanceSource {
  if (value !== 'manual' && value !== 'rfid') {
    throw new Error('Unexpected weekly table attendance source');
  }

  return value;
}

function parseSnapshot(
  value: unknown,
): WeeklyTableAttendanceSessionSnapshot {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table attendance snapshot');
  }

  const candidate = value as Record<string, unknown>;
  const locationName =
    candidate.locationName === undefined
      ? undefined
      : requireText(candidate.locationName, 'snapshot locationName');

  return {
    localDate: requireText(candidate.localDate, 'snapshot localDate'),
    title: requireText(candidate.title, 'snapshot title'),
    system: requireText(candidate.system, 'snapshot system'),
    gameMasterName: requireText(
      candidate.gameMasterName,
      'snapshot gameMasterName',
    ),
    startsAt: requireText(candidate.startsAt, 'snapshot startsAt'),
    timeZone: requireText(candidate.timeZone, 'snapshot timeZone'),
    ...(locationName ? { locationName } : {}),
  };
}

function parseSessionAttendance(
  value: unknown,
): WeeklyTableSessionAttendance {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table attendance response');
  }

  const candidate = value as Record<string, unknown>;

  return {
    sessionId: requireText(candidate.sessionId, 'sessionId'),
    weeklyTableId: requireText(candidate.weeklyTableId, 'weeklyTableId'),
    memberId: requireText(candidate.memberId, 'memberId'),
    source: parseSource(candidate.source),
  };
}

function parseAttendance(value: unknown): WeeklyTableAttendance {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table attendance response');
  }

  const candidate = value as Record<string, unknown>;

  return {
    ...parseSessionAttendance(candidate),
    subjectSnapshot: parseSnapshot(candidate.subjectSnapshot),
  };
}

function parseAttendanceList(
  value: unknown,
): WeeklyTableSessionAttendance[] {
  if (!Array.isArray(value)) {
    throw new Error('Unexpected weekly table attendance list response');
  }

  return value.map(parseSessionAttendance);
}

function parseRecordResult(
  value: unknown,
): RecordWeeklyTableAttendanceResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table attendance record response');
  }

  const candidate = value as Record<string, unknown>;

  if (typeof candidate.created !== 'boolean') {
    throw new Error('Unexpected weekly table attendance record response');
  }

  return {
    attendance: parseAttendance(candidate.attendance),
    created: candidate.created,
  };
}

function parseRemoveResult(
  value: unknown,
): RemoveWeeklyTableAttendanceResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table attendance removal response');
  }

  const candidate = value as Record<string, unknown>;

  if (candidate.deleted !== true) {
    throw new Error('Unexpected weekly table attendance removal response');
  }

  return {
    sessionId: requireText(candidate.sessionId, 'sessionId'),
    weeklyTableId: requireText(candidate.weeklyTableId, 'weeklyTableId'),
    memberId: requireText(candidate.memberId, 'memberId'),
    deleted: true,
  };
}

function normalizeMutationInput(
  sessionId: string,
  memberId: string,
): AttendanceMutationData {
  const normalizedSessionId = sessionId.trim();
  const normalizedMemberId = memberId.trim();

  if (!normalizedSessionId) {
    throw new Error('Weekly table session ID is required');
  }

  if (!normalizedMemberId) {
    throw new Error('Member ID is required');
  }

  return {
    sessionId: normalizedSessionId,
    memberId: normalizedMemberId,
  };
}

export async function listWeeklyTableSessionAttendances(
  sessionId: string,
): Promise<WeeklyTableSessionAttendance[]> {
  const normalizedSessionId = sessionId.trim();

  if (!normalizedSessionId) {
    throw new Error('Weekly table session ID is required');
  }

  const result = await listAttendancesCallable({
    sessionId: normalizedSessionId,
  });

  return parseAttendanceList(result.data);
}

export async function recordWeeklyTableAttendance(
  sessionId: string,
  memberId: string,
): Promise<RecordWeeklyTableAttendanceResult> {
  const input = normalizeMutationInput(sessionId, memberId);
  const result = await recordAttendanceCallable(input);

  return parseRecordResult(result.data);
}

export async function removeWeeklyTableAttendance(
  sessionId: string,
  memberId: string,
): Promise<RemoveWeeklyTableAttendanceResult> {
  const input = normalizeMutationInput(sessionId, memberId);
  const result = await removeAttendanceCallable(input);

  return parseRemoveResult(result.data);
}
