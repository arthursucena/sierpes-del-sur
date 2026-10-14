import { useEffect, useState } from 'react';

import { subscribeToPublicWeeklyTables } from '../services/weeklyTableService';
import type { WeeklyTable } from '../types/weeklyTable';

interface PublicWeeklyTablesState {
  weeklyTables: WeeklyTable[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function usePublicWeeklyTables(): PublicWeeklyTablesState {
  const [weeklyTables, setWeeklyTables] = useState<WeeklyTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  function retry() {
    setLoading(true);
    setError(null);
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) {
        setLoading(false);
        setError('La conexión está tardando más de lo esperado. Podés volver a intentar.');
      }
    }, 12000);
    const unsubscribe = subscribeToPublicWeeklyTables(
      (records) => {
        if (!active) return;
        clearTimeout(timeout);
        setWeeklyTables(records);
        setError(null);
        setLoading(false);
      },
      (loadError) => {
        if (!active) return;
        clearTimeout(timeout);
        console.error('Error loading public weekly tables:', loadError);
        setError('No pudimos cargar las mesas semanales.');
        setLoading(false);
      },
    );

    return () => {
      active = false;
      clearTimeout(timeout);
      unsubscribe();
    };
  }, [attempt]);

  return {
    weeklyTables,
    loading,
    error,
    retry,
  };
}
