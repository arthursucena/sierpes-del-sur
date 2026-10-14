import { normalizeTableDescription } from '../utils/tableDescription';
import {
  addDoc,
  collection,
  getDocs,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type {
  CreateWeeklyTableInput,
  IsoWeekday,
  WeeklyTable,
  WeeklyTableStatus,
} from '../types/weeklyTable';

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isWeeklyTableStatus(value: unknown): value is WeeklyTableStatus {
  return value === 'open' || value === 'paused';
}

function optionalText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = value.trim();

  return normalized || undefined;
}

function parseWeeklyTable(snapshot: DocumentSnapshot<DocumentData>): WeeklyTable {
  if (!snapshot.exists()) {
    throw new Error('Weekly table document does not exist');
  }

  const data = snapshot.data();

  if (typeof data.title !== 'string' || !data.title.trim()) {
    throw new Error('Invalid weekly table title');
  }

  if (typeof data.system !== 'string' || !data.system.trim()) {
    throw new Error('Invalid weekly table system');
  }

  if (typeof data.gameMasterName !== 'string' || !data.gameMasterName.trim()) {
    throw new Error('Invalid weekly table game master');
  }

  if (
    typeof data.weekday !== 'number' ||
    !Number.isInteger(data.weekday) ||
    data.weekday < 1 ||
    data.weekday > 7
  ) {
    throw new Error('Invalid weekly table weekday');
  }

  if (typeof data.startsAt !== 'string' || !LOCAL_TIME_PATTERN.test(data.startsAt)) {
    throw new Error('Invalid weekly table start time');
  }

  if (typeof data.timeZone !== 'string' || !data.timeZone.trim()) {
    throw new Error('Invalid weekly table time zone');
  }

  if (typeof data.capacity !== 'number' || !Number.isInteger(data.capacity) || data.capacity < 1) {
    throw new Error('Invalid weekly table capacity');
  }

  const confirmedCount = data.confirmedCount ?? 0;

  if (
    typeof confirmedCount !== 'number' ||
    !Number.isInteger(confirmedCount) ||
    confirmedCount < 0 ||
    confirmedCount > data.capacity
  ) {
    throw new Error('Invalid weekly table confirmed count');
  }

  if (typeof data.beginnerFriendly !== 'boolean') {
    throw new Error('Invalid weekly table beginner flag');
  }

  if (!isWeeklyTableStatus(data.status)) {
    throw new Error('Invalid weekly table status');
  }

  const gameMasterMemberId = optionalText(data.gameMasterMemberId);
  const locationName = optionalText(data.locationName);

  return {
    ...normalizeTableDescription(data),
    id: snapshot.id,
    title: data.title.trim(),
    system: data.system.trim(),
    gameMasterName: data.gameMasterName.trim(),
    weekday: data.weekday as IsoWeekday,
    startsAt: data.startsAt,
    timeZone: data.timeZone.trim(),
    capacity: data.capacity,
    confirmedCount,
    beginnerFriendly: data.beginnerFriendly,
    status: data.status,
    ...(gameMasterMemberId ? { gameMasterMemberId } : {}),
    ...(locationName ? { locationName } : {}),
  };
}

export function subscribeToPublicWeeklyTables(
  onWeeklyTables: (weeklyTables: WeeklyTable[]) => void,
  onError: (error: Error) => void,
): () => void {
  const reference = query(collection(firestore, 'weeklyTables'), where('status', '==', 'open'));

  return onSnapshot(
    reference,
    (snapshot) => {
      try {
        onWeeklyTables(snapshot.docs.map(parseWeeklyTable));
      } catch (error: unknown) {
        onError(error instanceof Error ? error : new Error('Invalid weekly table data'));
      }
    },
    (error) => {
      onError(error);
    },
  );
}

export async function getWeeklyTables(): Promise<WeeklyTable[]> {
  const snapshot = await getDocs(collection(firestore, 'weeklyTables'));

  return snapshot.docs.map(parseWeeklyTable);
}

export async function createWeeklyTable(input: CreateWeeklyTableInput): Promise<string> {
  if (!LOCAL_TIME_PATTERN.test(input.startsAt)) {
    throw new Error('Invalid weekly table start time');
  }

  if (!Number.isInteger(input.capacity) || input.capacity < 1) {
    throw new Error('Invalid weekly table capacity');
  }

  const gameMasterMemberId = optionalText(input.gameMasterMemberId);
  const locationName = optionalText(input.locationName);

  const reference = await addDoc(collection(firestore, 'weeklyTables'), {
    ...normalizeTableDescription(input),
    title: input.title.trim(),
    system: input.system.trim(),
    gameMasterName: input.gameMasterName.trim(),
    weekday: input.weekday,
    startsAt: input.startsAt,
    timeZone: input.timeZone.trim(),
    capacity: input.capacity,
    beginnerFriendly: input.beginnerFriendly,
    status: input.status,
    ...(gameMasterMemberId ? { gameMasterMemberId } : {}),
    ...(locationName ? { locationName } : {}),
  });

  return reference.id;
}
