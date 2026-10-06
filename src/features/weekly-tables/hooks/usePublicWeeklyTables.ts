import { useEffect, useState } from 'react';

import { subscribeToPublicWeeklyTables } from '../services/weeklyTableService';
import type { WeeklyTable } from '../types/weeklyTable';

interface PublicWeeklyTablesState {
  weeklyTables: WeeklyTable[];
  loading: boolean;
  error: string | null;
}

export function usePublicWeeklyTables(): PublicWeeklyTablesState {
  const [weeklyTables, setWeeklyTables] = useState<WeeklyTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToPublicWeeklyTables(
      (records) => {
        setWeeklyTables(records);
        setError(null);
        setLoading(false);
      },
      (loadError) => {
        console.error('Error loading public weekly tables:', loadError);
        setError('No pudimos cargar las mesas semanales.');
        setLoading(false);
      },
    );

    return unsubscribe;
  }, []);

  return {
    weeklyTables,
    loading,
    error,
  };
}
