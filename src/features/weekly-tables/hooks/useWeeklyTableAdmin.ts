import { useCallback, useEffect, useRef, useState } from 'react';

import {
  updateWeeklyTable,
  type WeeklyTableAdminUpdate,
} from '../services/weeklyTableAdminService';
import { getWeeklyTables } from '../services/weeklyTableService';
import type { WeeklyTable } from '../types/weeklyTable';

interface WeeklyTableAdminState {
  weeklyTables: WeeklyTable[];
  loading: boolean;
  savingTableId: string | null;
  error: string | null;
}

export interface UseWeeklyTableAdminResult extends WeeklyTableAdminState {
  saveWeeklyTable: (
    weeklyTableId: string,
    update: WeeklyTableAdminUpdate,
  ) => Promise<WeeklyTable | null>;
  adjustConfirmedCount: (weeklyTableId: string, delta: 1 | -1) => void;
}

export function useWeeklyTableAdmin(): UseWeeklyTableAdminResult {
  const [weeklyTables, setWeeklyTables] = useState<WeeklyTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingTableId, setSavingTableId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const loadWeeklyTables = useCallback(async (): Promise<WeeklyTable[]> => {
    const records = await getWeeklyTables();

    setWeeklyTables(records);
    setError(null);

    return records;
  }, []);

  useEffect(() => {
    let active = true;

    getWeeklyTables()
      .then((records) => {
        if (!active) {
          return;
        }

        setWeeklyTables(records);
        setError(null);
      })
      .catch((loadError: unknown) => {
        console.error('Error loading weekly tables:', loadError);

        if (active) {
          setError('No pudimos cargar las mesas semanales.');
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

  const saveWeeklyTable = useCallback(
    async (weeklyTableId: string, update: WeeklyTableAdminUpdate): Promise<WeeklyTable | null> => {
      if (savingRef.current) {
        return null;
      }

      savingRef.current = true;
      setSavingTableId(weeklyTableId);
      setError(null);

      try {
        try {
          await updateWeeklyTable(weeklyTableId, update);
        } catch (saveError: unknown) {
          console.error('Error updating weekly table:', saveError);
          setError('No pudimos guardar los cambios de la mesa.');
          return null;
        }

        try {
          const records = await loadWeeklyTables();
          const savedTable = records.find((table) => table.id === weeklyTableId);

          if (!savedTable) {
            throw new Error('Updated weekly table could not be reloaded');
          }

          return savedTable;
        } catch (reloadError: unknown) {
          console.error('Error reloading updated weekly table:', reloadError);
          setError('Los cambios se guardaron, pero no pudimos actualizar la información.');
          return null;
        }
      } finally {
        savingRef.current = false;
        setSavingTableId(null);
      }
    },
    [loadWeeklyTables],
  );

  const adjustConfirmedCount = useCallback((weeklyTableId: string, delta: 1 | -1) => {
    setWeeklyTables((currentTables) =>
      currentTables.map((table) => {
        if (table.id !== weeklyTableId) {
          return table;
        }

        const confirmedCount = table.confirmedCount + delta;

        if (confirmedCount < 0 || confirmedCount > table.capacity) {
          console.error('Invalid local weekly table occupancy adjustment', {
            weeklyTableId,
            confirmedCount,
            capacity: table.capacity,
          });
          return table;
        }

        return {
          ...table,
          confirmedCount,
        };
      }),
    );
  }, []);

  return {
    weeklyTables,
    loading,
    savingTableId,
    error,
    saveWeeklyTable,
    adjustConfirmedCount,
  };
}
