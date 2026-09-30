import { useEffect, useState } from 'react';

import { getPublicWeeklyTables } from '../services/weeklyTableService';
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
    let active = true;

    getPublicWeeklyTables()
      .then((records) => {
        if (active) {
          setWeeklyTables(records);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        console.error('Error loading public weekly tables:', loadError);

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

  return {
    weeklyTables,
    loading,
    error,
  };
}
