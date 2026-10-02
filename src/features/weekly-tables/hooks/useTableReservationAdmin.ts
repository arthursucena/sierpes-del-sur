import { useCallback, useEffect, useRef, useState } from 'react';

import {
  cancelTableReservation,
  confirmTableReservation,
  getTableReservations,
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
  reload: () => Promise<void>;
}

export function useTableReservationAdmin(): UseTableReservationAdminResult {
  const [reservations, setReservations] = useState<AdminTableReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<ReservationAdminAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actionInFlightRef = useRef(false);

  const loadReservations = useCallback(async () => {
    try {
      const records = await getTableReservations();
      setReservations(records);
      setError(null);
    } catch (loadError: unknown) {
      console.error('Error loading table reservations:', loadError);
      setError('No pudimos cargar las solicitudes de mesas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getTableReservations()
      .then((records) => {
        if (active) {
          setReservations(records);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        console.error('Error loading table reservations:', loadError);

        if (active) {
          setError('No pudimos cargar las solicitudes de mesas.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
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
        await loadReservations();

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
    [loadReservations],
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
        await loadReservations();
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
    [loadReservations],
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
        await loadReservations();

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
    [loadReservations],
  );

  return {
    reservations,
    loading,
    activeAction,
    error,
    confirmReservation,
    waitlistReservation,
    cancelReservation,
    reload: loadReservations,
  };
}
