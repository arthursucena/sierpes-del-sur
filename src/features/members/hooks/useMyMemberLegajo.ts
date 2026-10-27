import { useEffect, useState } from 'react';

import {
  getMyMemberLegajo,
  type MemberLegajo,
} from '../services/memberLegajoService';

export interface UseMyMemberLegajoResult {
  legajo: MemberLegajo | null;
  loading: boolean;
  error: string | null;
}

export function useMyMemberLegajo(memberId: string): UseMyMemberLegajoResult {
  const [legajo, setLegajo] = useState<MemberLegajo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLegajo() {
      try {
        const result = await getMyMemberLegajo(memberId);

        if (!active) {
          return;
        }

        setLegajo(result);
        setError(null);
      } catch (loadError) {
        console.error('Error loading own member legajo:', loadError);

        if (!active) {
          return;
        }

        setLegajo(null);
        setError('No pudimos cargar tu legajo.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadLegajo();

    return () => {
      active = false;
    };
  }, [memberId]);

  return {
    legajo,
    loading,
    error,
  };
}
