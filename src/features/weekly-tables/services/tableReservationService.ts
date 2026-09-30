import { httpsCallable } from 'firebase/functions';

import { firebaseFunctions } from '../../../services/firebase/functions';

export type ActiveTableReservationStatus = 'pending' | 'confirmed' | 'waitlisted';

export interface RequestTableReservationResult {
  reservationId: string;
  status: ActiveTableReservationStatus;
  created: boolean;
}

interface RequestTableReservationData {
  weeklyTableId: string;
}

const requestTableReservationCallable = httpsCallable<
  RequestTableReservationData,
  RequestTableReservationResult
>(firebaseFunctions, 'requestTableReservation');

function isActiveReservationStatus(value: unknown): value is ActiveTableReservationStatus {
  return value === 'pending' || value === 'confirmed' || value === 'waitlisted';
}

function parseRequestTableReservationResult(value: unknown): RequestTableReservationResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected table reservation response');
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.reservationId !== 'string' ||
    !candidate.reservationId.trim() ||
    !isActiveReservationStatus(candidate.status) ||
    typeof candidate.created !== 'boolean'
  ) {
    throw new Error('Unexpected table reservation response');
  }

  return {
    reservationId: candidate.reservationId,
    status: candidate.status,
    created: candidate.created,
  };
}

export async function requestTableReservation(
  weeklyTableId: string,
): Promise<RequestTableReservationResult> {
  const normalizedWeeklyTableId = weeklyTableId.trim();

  if (!normalizedWeeklyTableId) {
    throw new Error('Weekly table ID is required');
  }

  const result = await requestTableReservationCallable({
    weeklyTableId: normalizedWeeklyTableId,
  });

  return parseRequestTableReservationResult(result.data);
}
