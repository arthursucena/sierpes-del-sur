import { useCallback, useEffect, useState } from 'react';

import {
  confirmTableReservation,
  getTableReservations,
  type AdminTableReservation,
} from '../services/tableReservationAdminService';

interface TableReservationAdminState {
  reservations: AdminTableReservation[];
  loading: boolean;
  confirmingReservationId: string | null;
  error: string | null;
}

interface UseTableReservationAdminResult extends TableReservationAdminState {
  confirmReservation: (reservationId: string) => Promise<boolean>;
  reload: () => Promise<void>;
}

export function useTableReservationAdmin(): UseTableReservationAdminResult {
  const [reservations, setReservations] = useState<AdminTableReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmingReservationId, setConfirmingReservationId] = useState<string | null>(null);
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
      if (confirmingReservationId) {
        return false;
      }

      setConfirmingReservationId(reservationId);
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
        setConfirmingReservationId(null);
      }
    },
    [confirmingReservationId, loadReservations],
  );

  return {
    reservations,
    loading,
    confirmingReservationId,
    error,
    confirmReservation,
    reload: loadReservations,
  };
}
