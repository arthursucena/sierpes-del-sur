import { useCallback, useState } from 'react';

import {
  requestTableReservation,
  type RequestTableReservationResult,
} from '../services/tableReservationService';

interface TableReservationRequestState {
  submittingTableId: string | null;
  feedbackTableId: string | null;
  result: RequestTableReservationResult | null;
  error: string | null;
}

interface UseTableReservationRequestResult extends TableReservationRequestState {
  requestReservation: (weeklyTableId: string) => Promise<RequestTableReservationResult | null>;
  clearFeedback: () => void;
}

export function useTableReservationRequest(): UseTableReservationRequestResult {
  const [submittingTableId, setSubmittingTableId] = useState<string | null>(null);
  const [feedbackTableId, setFeedbackTableId] = useState<string | null>(null);
  const [result, setResult] = useState<RequestTableReservationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestReservation = useCallback(
    async (weeklyTableId: string): Promise<RequestTableReservationResult | null> => {
      if (submittingTableId) {
        return null;
      }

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
        setSubmittingTableId(null);
      }
    },
    [submittingTableId],
  );

  const clearFeedback = useCallback(() => {
    setFeedbackTableId(null);
    setResult(null);
    setError(null);
  }, []);

  return {
    submittingTableId,
    feedbackTableId,
    result,
    error,
    requestReservation,
    clearFeedback,
  };
}
