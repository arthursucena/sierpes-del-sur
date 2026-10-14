import { httpsCallable } from '../../../services/firebase/callable';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type {
  WeeklyTableSession,
  WeeklyTableSessionStatus,
} from '../types/weeklyTableAttendance';

interface CreateWeeklyTableSessionData {
  weeklyTableId: string;
  localDate: string;
}

interface CreateWeeklyTableSessionResult {
  session: WeeklyTableSession;
  created: boolean;
}

const createWeeklyTableSessionCallable = httpsCallable<
  CreateWeeklyTableSessionData,
  unknown
>(firebaseFunctions, 'createWeeklyTableSession');

const listWeeklyTableSessionsCallable = httpsCallable<void, unknown>(
  firebaseFunctions,
  'listWeeklyTableSessions',
);

function requireText(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Unexpected weekly table session ${field}`);
  }

  return value.trim();
}

function parseStatus(value: unknown): WeeklyTableSessionStatus {
  if (value !== 'scheduled' && value !== 'cancelled') {
    throw new Error('Unexpected weekly table session status');
  }

  return value;
}

function parseWeeklyTableSession(value: unknown): WeeklyTableSession {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table session response');
  }

  const candidate = value as Record<string, unknown>;
  const locationName =
    candidate.locationName === undefined
      ? undefined
      : requireText(candidate.locationName, 'locationName');

  return {
    id: requireText(candidate.id, 'id'),
    weeklyTableId: requireText(candidate.weeklyTableId, 'weeklyTableId'),
    localDate: requireText(candidate.localDate, 'localDate'),
    title: requireText(candidate.title, 'title'),
    system: requireText(candidate.system, 'system'),
    gameMasterName: requireText(candidate.gameMasterName, 'gameMasterName'),
    startsAt: requireText(candidate.startsAt, 'startsAt'),
    timeZone: requireText(candidate.timeZone, 'timeZone'),
    ...(locationName ? { locationName } : {}),
    status: parseStatus(candidate.status),
  };
}

function parseCreateWeeklyTableSessionResult(
  value: unknown,
): CreateWeeklyTableSessionResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table session creation response');
  }

  const candidate = value as Record<string, unknown>;

  if (typeof candidate.created !== 'boolean') {
    throw new Error('Unexpected weekly table session creation response');
  }

  return {
    session: parseWeeklyTableSession(candidate.session),
    created: candidate.created,
  };
}

function parseWeeklyTableSessionList(value: unknown): WeeklyTableSession[] {
  if (!Array.isArray(value)) {
    throw new Error('Unexpected weekly table session list response');
  }

  return value.map(parseWeeklyTableSession);
}

export async function createWeeklyTableSession(
  weeklyTableId: string,
  localDate: string,
): Promise<CreateWeeklyTableSessionResult> {
  const normalizedWeeklyTableId = weeklyTableId.trim();
  const normalizedLocalDate = localDate.trim();

  if (!normalizedWeeklyTableId) {
    throw new Error('Weekly table ID is required');
  }

  if (!normalizedLocalDate) {
    throw new Error('Weekly table session date is required');
  }

  const result = await createWeeklyTableSessionCallable({
    weeklyTableId: normalizedWeeklyTableId,
    localDate: normalizedLocalDate,
  });

  return parseCreateWeeklyTableSessionResult(result.data);
}

export async function listWeeklyTableSessions(): Promise<WeeklyTableSession[]> {
  const result = await listWeeklyTableSessionsCallable();

  return parseWeeklyTableSessionList(result.data);
}
