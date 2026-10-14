import {
  onSnapshot,
  collection,
  Timestamp,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { httpsCallable } from '../../../services/firebase/callable';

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
  changed: boolean;
}

interface WaitlistTableReservationData {
  reservationId: string;
}

interface WaitlistTableReservationResult {
  reservationId: string;
  status: 'waitlisted';
  changed: boolean;
}

interface CancelTableReservationData {
  reservationId: string;
}

interface CancelTableReservationResult {
  reservationId: string;
  status: 'cancelled';
  changed: boolean;
}

const confirmTableReservationCallable = httpsCallable<
  ConfirmTableReservationData,
  ConfirmTableReservationResult
>(firebaseFunctions, 'confirmTableReservation');

const waitlistTableReservationCallable = httpsCallable<
  WaitlistTableReservationData,
  WaitlistTableReservationResult
>(firebaseFunctions, 'waitlistTableReservation');

const cancelTableReservationCallable = httpsCallable<
  CancelTableReservationData,
  CancelTableReservationResult
>(firebaseFunctions, 'cancelTableReservation');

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
    candidate.status !== 'confirmed' ||
    typeof candidate.changed !== 'boolean'
  ) {
    throw new Error('Unexpected table reservation confirmation response');
  }

  return {
    reservationId: candidate.reservationId.trim(),
    status: 'confirmed',
    changed: candidate.changed,
  };
}

function parseWaitlistTableReservationResult(value: unknown): WaitlistTableReservationResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected table reservation waitlist response');
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.reservationId !== 'string' ||
    !candidate.reservationId.trim() ||
    candidate.status !== 'waitlisted' ||
    typeof candidate.changed !== 'boolean'
  ) {
    throw new Error('Unexpected table reservation waitlist response');
  }

  return {
    reservationId: candidate.reservationId.trim(),
    status: 'waitlisted',
    changed: candidate.changed,
  };
}

function parseCancelTableReservationResult(value: unknown): CancelTableReservationResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Unexpected table reservation cancellation response');
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.reservationId !== 'string' ||
    !candidate.reservationId.trim() ||
    candidate.status !== 'cancelled' ||
    typeof candidate.changed !== 'boolean'
  ) {
    throw new Error('Unexpected table reservation cancellation response');
  }

  return {
    reservationId: candidate.reservationId.trim(),
    status: 'cancelled',
    changed: candidate.changed,
  };
}

export function subscribeToTableReservations(
  onReservations: (reservations: AdminTableReservation[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(firestore, 'tableReservations'),
    (snapshot) => {
      try {
        onReservations(snapshot.docs.map(parseTableReservation));
      } catch (snapshotError: unknown) {
        onError(
          snapshotError instanceof Error
            ? snapshotError
            : new Error('Unexpected table reservation snapshot error'),
        );
      }
    },
    (snapshotError) => {
      onError(snapshotError);
    },
  );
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

export async function waitlistTableReservation(
  reservationId: string,
): Promise<WaitlistTableReservationResult> {
  const normalizedReservationId = reservationId.trim();

  if (!normalizedReservationId) {
    throw new Error('Reservation ID is required');
  }

  const result = await waitlistTableReservationCallable({
    reservationId: normalizedReservationId,
  });

  return parseWaitlistTableReservationResult(result.data);
}

export async function cancelTableReservation(
  reservationId: string,
): Promise<CancelTableReservationResult> {
  const normalizedReservationId = reservationId.trim();

  if (!normalizedReservationId) {
    throw new Error('Reservation ID is required');
  }

  const result = await cancelTableReservationCallable({
    reservationId: normalizedReservationId,
  });

  return parseCancelTableReservationResult(result.data);
}
