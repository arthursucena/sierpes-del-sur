import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getMyTableReservations,
  requestTableReservation,
  type ActiveTableReservationStatus,
  type MyTableReservation,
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
  getReservationStatus: (weeklyTableId: string) => ActiveTableReservationStatus | null;
}

export function useTableReservationRequest(
  userId: string | null,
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
    let active = true;

    if (!userId) {
      return () => {
        active = false;
      };
    }

    getMyTableReservations()
      .then((reservations) => {
        if (!active) {
          return;
        }

        const indexedReservations = Object.fromEntries(
          reservations.map((reservation) => [reservation.weeklyTableId, reservation]),
        );

        setReservationsByTableId(indexedReservations);
      })
      .catch((loadError: unknown) => {
        console.error('Error loading member table reservations:', loadError);

        if (active) {
          setError('No pudimos cargar el estado de tus reservas.');
        }
      })
      .finally(() => {
        if (active) {
          setLoadedForUserId(userId);
        }
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const loadingReservations = userId !== null && loadedForUserId !== userId;

  const requestReservation = useCallback(
    async (weeklyTableId: string): Promise<RequestTableReservationResult | null> => {
      if (
        !userId ||
        loadingReservations ||
        submittingRef.current ||
        reservationsByTableId[weeklyTableId]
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
    (weeklyTableId: string): ActiveTableReservationStatus | null => {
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
