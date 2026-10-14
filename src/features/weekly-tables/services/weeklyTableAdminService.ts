import { httpsCallable } from '../../../services/firebase/callable';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type { IsoWeekday, WeeklyTableStatus } from '../types/weeklyTable';

export interface WeeklyTableAdminUpdate {
  title: string;
  system: string;
  gameMasterName: string;
  weekday: IsoWeekday;
  startsAt: string;
  timeZone: string;
  locationName?: string;
  synopsis?: string;
  tone?: string;
  commitment?: string;
  requirements?: string;
  ageGuidance?: string;
  safetyAgreements?: string;
  capacity: number;
  beginnerFriendly: boolean;
  status: WeeklyTableStatus;
}

interface UpdateWeeklyTableData {
  weeklyTableId: string;
  update: WeeklyTableAdminUpdate;
}

interface UpdateWeeklyTableResult {
  weeklyTableId: string;
  changed: true;
}

const updateWeeklyTableCallable = httpsCallable<UpdateWeeklyTableData, UpdateWeeklyTableResult>(
  firebaseFunctions,
  'updateWeeklyTable',
);

function parseUpdateWeeklyTableResult(value: unknown): UpdateWeeklyTableResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected weekly table update response');
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.weeklyTableId !== 'string' ||
    !candidate.weeklyTableId.trim() ||
    candidate.changed !== true
  ) {
    throw new Error('Unexpected weekly table update response');
  }

  return {
    weeklyTableId: candidate.weeklyTableId.trim(),
    changed: candidate.changed,
  };
}

export async function updateWeeklyTable(
  weeklyTableId: string,
  update: WeeklyTableAdminUpdate,
): Promise<UpdateWeeklyTableResult> {
  const normalizedWeeklyTableId = weeklyTableId.trim();

  if (!normalizedWeeklyTableId) {
    throw new Error('Weekly table ID is required');
  }

  const result = await updateWeeklyTableCallable({
    weeklyTableId: normalizedWeeklyTableId,
    update,
  });

  return parseUpdateWeeklyTableResult(result.data);
}
