import { useCallback, useEffect, useState } from 'react';

import {
  confirmTableReservation,
  getTableReservations,
  waitlistTableReservation,
  type AdminTableReservation,
} from '../services/tableReservationAdminService';

type ReservationAdminActionType = 'confirm' | 'waitlist';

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

interface UseTableReservationAdminResult extends TableReservationAdminState {
  confirmReservation: (reservationId: string) => Promise<boolean>;
  waitlistReservation: (reservationId: string) => Promise<boolean>;
  reload: () => Promise<void>;
}

export function useTableReservationAdmin(): UseTableReservationAdminResult {
  const [reservations, setReservations] = useState<AdminTableReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<ReservationAdminAction | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    async (reservationId: string): Promise<boolean> => {
      if (activeAction) {
        return false;
      }

      setActiveAction({
        reservationId,
        type: 'confirm',
      });
      setError(null);

      try {
        await confirmTableReservation(reservationId);
        await loadReservations();
        return true;
      } catch (confirmationError: unknown) {
        console.error('Error confirming table reservation:', confirmationError);
        setError('No pudimos confirmar la reserva.');
        return false;
      } finally {
        setActiveAction(null);
      }
    },
    [activeAction, loadReservations],
  );

  const waitlistReservation = useCallback(
    async (reservationId: string): Promise<boolean> => {
      if (activeAction) {
        return false;
      }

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
        setActiveAction(null);
      }
    },
    [activeAction, loadReservations],
  );

  return {
    reservations,
    loading,
    activeAction,
    error,
    confirmReservation,
    waitlistReservation,
    reload: loadReservations,
  };
}
