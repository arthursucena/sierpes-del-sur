import { useCallback, useEffect, useRef, useState } from 'react';

import {
  cancelTableReservation,
  confirmTableReservation,
  subscribeToTableReservations,
  waitlistTableReservation,
  type AdminTableReservation,
} from '../services/tableReservationAdminService';

type ReservationAdminActionType = 'confirm' | 'waitlist' | 'cancel';

interface ReservationAdminAction {
  reservationId: string;
  type: ReservationAdminActionType;
}

interface TableReservationAdminState {
  reservations: AdminTableReservation[];
  loading: boolean;
  activeAction: ReservationAdminAction | null;
  error: string | null;
}

export interface ReservationMutationResult {
  succeeded: boolean;
  changed: boolean;
}

interface UseTableReservationAdminResult extends TableReservationAdminState {
  confirmReservation: (reservationId: string) => Promise<ReservationMutationResult>;
  waitlistReservation: (reservationId: string) => Promise<boolean>;
  cancelReservation: (reservationId: string) => Promise<ReservationMutationResult>;
}

export function useTableReservationAdmin(): UseTableReservationAdminResult {
  const [reservations, setReservations] = useState<AdminTableReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<ReservationAdminAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actionInFlightRef = useRef(false);

  useEffect(() => {
    const unsubscribe = subscribeToTableReservations(
      (records) => {
        setReservations(records);
        setError(null);
        setLoading(false);
      },
      (subscriptionError) => {
        console.error(
          'Error subscribing to table reservations:',
          subscriptionError,
        );
        setError('No pudimos cargar las solicitudes de mesas.');
        setLoading(false);
      },
    );

    return unsubscribe;
  }, []);

  const confirmReservation = useCallback(
    async (reservationId: string): Promise<ReservationMutationResult> => {
      if (actionInFlightRef.current) {
        return { succeeded: false, changed: false };
      }

      actionInFlightRef.current = true;
      setActiveAction({
        reservationId,
        type: 'confirm',
      });
      setError(null);

      try {
        const result = await confirmTableReservation(reservationId);

        setReservations((currentReservations) =>
          currentReservations.map((reservation) =>
            reservation.id === reservationId
              ? { ...reservation, status: 'confirmed' }
              : reservation,
          ),
        );

        return {
          succeeded: true,
          changed: result.changed,
        };
      } catch (confirmationError: unknown) {
        console.error('Error confirming table reservation:', confirmationError);
        setError('No pudimos confirmar la reserva.');
        return { succeeded: false, changed: false };
      } finally {
        actionInFlightRef.current = false;
        setActiveAction(null);
      }
    },
    [],
  );

  const waitlistReservation = useCallback(
    async (reservationId: string): Promise<boolean> => {
      if (actionInFlightRef.current) {
        return false;
      }

      actionInFlightRef.current = true;
      setActiveAction({
        reservationId,
        type: 'waitlist',
      });
      setError(null);

      try {
        await waitlistTableReservation(reservationId);

        setReservations((currentReservations) =>
          currentReservations.map((reservation) =>
            reservation.id === reservationId
              ? { ...reservation, status: 'waitlisted' }
              : reservation,
          ),
        );

        return true;
      } catch (waitlistError: unknown) {
        console.error('Error waitlisting table reservation:', waitlistError);
        setError('No pudimos pasar la reserva a lista de espera.');
        return false;
      } finally {
        actionInFlightRef.current = false;
        setActiveAction(null);
      }
    },
    [],
  );

  const cancelReservation = useCallback(
    async (reservationId: string): Promise<ReservationMutationResult> => {
      if (actionInFlightRef.current) {
        return { succeeded: false, changed: false };
      }

      actionInFlightRef.current = true;
      setActiveAction({
        reservationId,
        type: 'cancel',
      });
      setError(null);

      try {
        const result = await cancelTableReservation(reservationId);

        setReservations((currentReservations) =>
          currentReservations.map((reservation) =>
            reservation.id === reservationId
              ? { ...reservation, status: 'cancelled' }
              : reservation,
          ),
        );

        return {
          succeeded: true,
          changed: result.changed,
        };
      } catch (cancellationError: unknown) {
        console.error('Error cancelling table reservation:', cancellationError);
        setError('No pudimos cancelar la reserva.');
        return { succeeded: false, changed: false };
      } finally {
        actionInFlightRef.current = false;
        setActiveAction(null);
      }
    },
    [],
  );

  return {
    reservations,
    loading,
    activeAction,
    error,
    confirmReservation,
    waitlistReservation,
    cancelReservation,
  };
}
