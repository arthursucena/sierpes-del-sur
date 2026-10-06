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

  useEffect(() => {
    if (!userId || !memberId) {
      return;
    }

    const unsubscribe = subscribeToMyTableReservations(
      memberId,
      (reservations) => {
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
        setError(null);
        setLoadedForUserId(userId);
      },
      (subscriptionError) => {
        console.error(
          'Error subscribing to member table reservations:',
          subscriptionError,
        );
        setError('No pudimos cargar el estado de tus reservas.');
        setLoadedForUserId(userId);
      },
    );

    return unsubscribe;
  }, [userId, memberId]);

  const loadingReservations = userId !== null && loadedForUserId !== userId;

  const requestReservation = useCallback(
    async (weeklyTableId: string): Promise<RequestTableReservationResult | null> => {
      if (
        !userId ||
        loadingReservations ||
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

        setReservationsByTableId((currentReservations) => ({
          ...currentReservations,
          [weeklyTableId]: {
            reservationId: reservation.reservationId,
            weeklyTableId,
            status: reservation.status,
          },
        }));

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
    [userId, loadingReservations, reservationsByTableId],
  );

  const clearFeedback = useCallback(() => {
    setFeedbackTableId(null);
    setResult(null);
    setError(null);
  }, []);

  const getReservationStatus = useCallback(
    (weeklyTableId: string): MyTableReservationStatus | null => {
      if (!userId || loadedForUserId !== userId) {
        return null;
      }

      return reservationsByTableId[weeklyTableId]?.status ?? null;
    },
    [loadedForUserId, reservationsByTableId, userId],
  );

  return {
    submittingTableId,
    feedbackTableId,
    result,
    error,
    loadingReservations,
    reservationsByTableId,
    requestReservation,
    clearFeedback,
    getReservationStatus,
  };
}
