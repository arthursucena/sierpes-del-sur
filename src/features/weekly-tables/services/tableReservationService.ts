import {
  collection,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { httpsCallable } from '../../../services/firebase/callable';

import { firestore } from '../../../services/firebase/firestore';
import { firebaseFunctions } from '../../../services/firebase/functions';

export type ActiveTableReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'waitlisted';

export type MyTableReservationStatus =
  | ActiveTableReservationStatus
  | 'cancelled';

export interface RequestTableReservationResult {
  reservationId: string;
  status: ActiveTableReservationStatus;
  created: boolean;
}

export interface MyTableReservation {
  reservationId: string;
  weeklyTableId: string;
  status: MyTableReservationStatus;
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

function isMyTableReservationStatus(
  value: unknown,
): value is MyTableReservationStatus {
  return isActiveReservationStatus(value) || value === 'cancelled';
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
      !isMyTableReservationStatus(candidate.status)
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

function parseMyTableReservationSnapshot(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): MyTableReservation {
  const data = snapshot.data();

  if (
    typeof data.weeklyTableId !== 'string' ||
    !data.weeklyTableId.trim() ||
    !data.requester ||
    typeof data.requester !== 'object' ||
    data.requester.type !== 'member' ||
    typeof data.requester.memberId !== 'string' ||
    !data.requester.memberId.trim() ||
    !isMyTableReservationStatus(data.status)
  ) {
    throw new Error('Unexpected table reservation snapshot');
  }

  return {
    reservationId: snapshot.id,
    weeklyTableId: data.weeklyTableId.trim(),
    status: data.status,
  };
}

export function subscribeToMyTableReservations(
  memberId: string,
  onReservations: (reservations: MyTableReservation[]) => void,
  onError: (error: Error) => void,
): () => void {
  const normalizedMemberId = memberId.trim();

  if (!normalizedMemberId) {
    throw new Error('Member ID is required');
  }

  const reservationsQuery = query(
    collection(firestore, 'tableReservations'),
    where('requester.memberId', '==', normalizedMemberId),
  );

  return onSnapshot(
    reservationsQuery,
    (snapshot) => {
      try {
        onReservations(snapshot.docs.map(parseMyTableReservationSnapshot));
      } catch (snapshotError: unknown) {
        onError(
          snapshotError instanceof Error
            ? snapshotError
            : new Error('Unexpected member reservation snapshot error'),
        );
      }
    },
    (snapshotError) => {
      onError(snapshotError);
    },
  );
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
