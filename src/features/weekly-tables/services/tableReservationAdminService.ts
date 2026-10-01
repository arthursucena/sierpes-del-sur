import {
  collection,
  getDocs,
  Timestamp,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { firestore } from '../../../services/firebase/firestore';
import { firebaseFunctions } from '../../../services/firebase/functions';

export type TableReservationStatus = 'pending' | 'confirmed' | 'waitlisted' | 'cancelled';

export interface AdminTableReservation {
  id: string;
  weeklyTableId: string;
  memberId: string;
  status: TableReservationStatus;
  createdAt: string;
}

interface ConfirmTableReservationData {
  reservationId: string;
}

interface ConfirmTableReservationResult {
  reservationId: string;
  status: 'confirmed';
}

const confirmTableReservationCallable = httpsCallable<
  ConfirmTableReservationData,
  ConfirmTableReservationResult
>(firebaseFunctions, 'confirmTableReservation');

function isTableReservationStatus(value: unknown): value is TableReservationStatus {
  return (
    value === 'pending' || value === 'confirmed' || value === 'waitlisted' || value === 'cancelled'
  );
}

function parseTableReservation(snapshot: DocumentSnapshot<DocumentData>): AdminTableReservation {
  if (!snapshot.exists()) {
    throw new Error('Table reservation document does not exist');
  }

  const data = snapshot.data();

  if (typeof data.weeklyTableId !== 'string' || !data.weeklyTableId.trim()) {
    throw new Error('Invalid table reservation weekly table ID');
  }

  if (
    !data.requester ||
    typeof data.requester !== 'object' ||
    data.requester.type !== 'member' ||
    typeof data.requester.memberId !== 'string' ||
    !data.requester.memberId.trim()
  ) {
    throw new Error('Invalid table reservation requester');
  }

  if (!isTableReservationStatus(data.status)) {
    throw new Error('Invalid table reservation status');
  }

  const createdAt =
    data.createdAt instanceof Timestamp
      ? data.createdAt.toDate().toISOString()
      : typeof data.createdAt === 'string' && data.createdAt.trim()
        ? data.createdAt
        : null;

  if (!createdAt) {
    throw new Error('Invalid table reservation createdAt');
  }

  return {
    id: snapshot.id,
    weeklyTableId: data.weeklyTableId.trim(),
    memberId: data.requester.memberId.trim(),
    status: data.status,
    createdAt,
  };
}

function parseConfirmTableReservationResult(value: unknown): ConfirmTableReservationResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected table reservation confirmation response');
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.reservationId !== 'string' ||
    !candidate.reservationId.trim() ||
    candidate.status !== 'confirmed'
  ) {
    throw new Error('Unexpected table reservation confirmation response');
  }

  return {
    reservationId: candidate.reservationId,
    status: 'confirmed',
  };
}

export async function getTableReservations(): Promise<AdminTableReservation[]> {
  const snapshot = await getDocs(collection(firestore, 'tableReservations'));

  return snapshot.docs.map(parseTableReservation);
}

export async function confirmTableReservation(
  reservationId: string,
): Promise<ConfirmTableReservationResult> {
  const normalizedReservationId = reservationId.trim();

  if (!normalizedReservationId) {
    throw new Error('Reservation ID is required');
  }

  const result = await confirmTableReservationCallable({
    reservationId: normalizedReservationId,
  });

  return parseConfirmTableReservationResult(result.data);
}
