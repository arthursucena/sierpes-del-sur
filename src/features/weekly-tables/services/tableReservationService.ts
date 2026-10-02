import { httpsCallable } from 'firebase/functions';

import { firebaseFunctions } from '../../../services/firebase/functions';

export type ActiveTableReservationStatus = 'pending' | 'confirmed' | 'waitlisted';

export interface RequestTableReservationResult {
  reservationId: string;
  status: ActiveTableReservationStatus;
  created: boolean;
}

export interface MyTableReservation {
  reservationId: string;
  weeklyTableId: string;
  status: ActiveTableReservationStatus;
}

interface RequestTableReservationData {
  weeklyTableId: string;
}

const requestTableReservationCallable = httpsCallable<
  RequestTableReservationData,
  RequestTableReservationResult
>(firebaseFunctions, 'requestTableReservation');

const getMyTableReservationsCallable = httpsCallable<void, unknown>(
  firebaseFunctions,
  'getMyTableReservations',
);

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

function parseMyTableReservations(value: unknown): MyTableReservation[] {
  if (!Array.isArray(value)) {
    throw new Error('Unexpected table reservations response');
  }

  return value.map((item) => {
    if (!item || typeof item !== 'object') {
      throw new Error('Unexpected table reservations response');
    }

    const candidate = item as Record<string, unknown>;

    if (
      typeof candidate.reservationId !== 'string' ||
      !candidate.reservationId.trim() ||
      typeof candidate.weeklyTableId !== 'string' ||
      !candidate.weeklyTableId.trim() ||
      !isActiveReservationStatus(candidate.status)
    ) {
      throw new Error('Unexpected table reservations response');
    }

    return {
      reservationId: candidate.reservationId.trim(),
      weeklyTableId: candidate.weeklyTableId.trim(),
      status: candidate.status,
    };
  });
}

export async function getMyTableReservations(): Promise<MyTableReservation[]> {
  const result = await getMyTableReservationsCallable();

  return parseMyTableReservations(result.data);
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
