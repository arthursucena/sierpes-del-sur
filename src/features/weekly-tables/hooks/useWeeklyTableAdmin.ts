import { useCallback, useEffect, useRef, useState } from 'react';

import {
  updateWeeklyTable,
  type WeeklyTableAdminUpdate,
} from '../services/weeklyTableAdminService';
import {
  createWeeklyTable,
  getWeeklyTables,
} from '../services/weeklyTableService';
import type {
  CreateWeeklyTableInput,
  WeeklyTable,
} from '../types/weeklyTable';

interface WeeklyTableAdminState {
  weeklyTables: WeeklyTable[];
  loading: boolean;
  creating: boolean;
  savingTableId: string | null;
  error: string | null;
}

export interface UseWeeklyTableAdminResult extends WeeklyTableAdminState {
  createTable: (
    input: CreateWeeklyTableInput,
  ) => Promise<WeeklyTable | null>;
  saveWeeklyTable: (
    weeklyTableId: string,
    update: WeeklyTableAdminUpdate,
  ) => Promise<WeeklyTable | null>;
  adjustConfirmedCount: (weeklyTableId: string, delta: 1 | -1) => void;
}

export function useWeeklyTableAdmin(): UseWeeklyTableAdminResult {
  const [weeklyTables, setWeeklyTables] = useState<WeeklyTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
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

  const createTable = useCallback(
    async (input: CreateWeeklyTableInput): Promise<WeeklyTable | null> => {
      if (savingRef.current) {
        return null;
      }

      savingRef.current = true;
      setCreating(true);
      setError(null);

      try {
        const weeklyTableId = await createWeeklyTable(input);
        const records = await loadWeeklyTables();
        const createdTable = records.find(
          (table) => table.id === weeklyTableId,
        );

        if (!createdTable) {
          throw new Error('Created weekly table could not be reloaded');
        }

        return createdTable;
      } catch (createError: unknown) {
        console.error('Error creating weekly table:', createError);
        setError('No pudimos crear la mesa semanal.');
        return null;
      } finally {
        savingRef.current = false;
        setCreating(false);
      }
    },
    [loadWeeklyTables],
  );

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
    creating,
    savingTableId,
    error,
    createTable,
    saveWeeklyTable,
    adjustConfirmedCount,
  };
}
