import { useCallback, useEffect, useRef, useState } from 'react';

import {
  requestTableReservation,
  subscribeToMyTableReservations,
  type MyTableReservation,
  type MyTableReservationStatus,
  type RequestTableReservationResult,
} from '../services/tableReservationService';

interface TableReservationRequestState {
  submittingTableId: string | null;
  feedbackTableId: string | null;
  result: RequestTableReservationResult | null;
  error: string | null;
  loadingReservations: boolean;
  reservationsLoadFailed: boolean;
  retryReservations: () => void;
  reservationsByTableId: Record<string, MyTableReservation>;
}

interface UseTableReservationRequestResult extends TableReservationRequestState {
  requestReservation: (weeklyTableId: string) => Promise<RequestTableReservationResult | null>;
  clearFeedback: () => void;
  getReservationStatus: (weeklyTableId: string) => MyTableReservationStatus | null;
}

export function useTableReservationRequest(
  userId: string | null,
  memberId: string | null,
): UseTableReservationRequestResult {
  const [submittingTableId, setSubmittingTableId] = useState<string | null>(null);
  const [feedbackTableId, setFeedbackTableId] = useState<string | null>(null);
  const [result, setResult] = useState<RequestTableReservationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const [reservationsByTableId, setReservationsByTableId] = useState<
    Record<string, MyTableReservation>
  >({});
  const submittingRef = useRef(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [subscriptionState, setSubscriptionState] = useState<{
    identity: string;
    attempt: number;
    status: 'ready' | 'error';
  } | null>(null);

  const identity = userId && memberId ? `${userId}:${memberId}` : null;

  useEffect(() => {
    if (!userId || !memberId) {
      return;
    }

    let active = true;

    const unsubscribe = subscribeToMyTableReservations(
      memberId,
      (reservations) => {
        if (!active) return;

        const indexedReservations = reservations.reduce<
          Record<string, MyTableReservation>
        >((current, reservation) => {
          const existing = current[reservation.weeklyTableId];

          if (
            !existing ||
            (existing.status === 'cancelled' && reservation.status !== 'cancelled')
          ) {
            current[reservation.weeklyTableId] = reservation;
          }

          return current;
        }, {});

        setReservationsByTableId(indexedReservations);
        setLoadedForUserId(userId);
        setSubscriptionState({
          identity: `${userId}:${memberId}`,
          attempt: loadAttempt,
          status: 'ready',
        });
      },
      (subscriptionError) => {
        if (!active) return;

        console.error(
          'Error subscribing to member table reservations:',
          subscriptionError,
        );

        setSubscriptionState({
          identity: `${userId}:${memberId}`,
          attempt: loadAttempt,
          status: 'error',
        });
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId, memberId, loadAttempt]);

  const currentSubscription =
    subscriptionState?.identity === identity &&
    subscriptionState?.attempt === loadAttempt
      ? subscriptionState
      : null;

  const loadingReservations =
    identity !== null && currentSubscription === null;

  const reservationsLoadFailed =
    identity !== null && currentSubscription?.status === 'error';

  const retryReservations = useCallback(() => {
    setLoadAttempt((current) => current + 1);
  }, []);

  const requestReservation = useCallback(
    async (weeklyTableId: string): Promise<RequestTableReservationResult | null> => {
      if (
        !userId ||
        loadingReservations ||
        reservationsLoadFailed ||
        submittingRef.current ||
        (reservationsByTableId[weeklyTableId] &&
          reservationsByTableId[weeklyTableId].status !== 'cancelled')
      ) {
        return null;
      }

      submittingRef.current = true;
      setSubmittingTableId(weeklyTableId);
      setFeedbackTableId(weeklyTableId);
      setResult(null);
      setError(null);

      try {
        const reservation = await requestTableReservation(weeklyTableId);

        setResult(reservation);
        return reservation;
      } catch (requestError: unknown) {
        console.error('Error requesting table reservation:', requestError);
        setError('No pudimos registrar tu solicitud de reserva.');
        return null;
      } finally {
        submittingRef.current = false;
        setSubmittingTableId(null);
      }
    },
    [userId, loadingReservations, reservationsLoadFailed, reservationsByTableId],
  );

  const clearFeedback = useCallback(() => {
    setFeedbackTableId(null);
    setResult(null);
    setError(null);
  }, []);

  const getReservationStatus = useCallback(
    (weeklyTableId: string): MyTableReservationStatus | null => {
      if (
        !userId ||
        !memberId ||
        loadedForUserId !== userId ||
        currentSubscription?.status !== 'ready'
      ) {
        return null;
      }

      return reservationsByTableId[weeklyTableId]?.status ?? null;
    },
    [loadedForUserId, reservationsByTableId, userId, memberId, currentSubscription],
  );

  return {
    submittingTableId,
    feedbackTableId,
    result,
    error,
    loadingReservations,
    reservationsLoadFailed,
    retryReservations,
    reservationsByTableId,
    requestReservation,
    clearFeedback,
    getReservationStatus,
  };
}
