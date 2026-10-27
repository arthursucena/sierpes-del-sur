import { useEffect, useState } from 'react';

import {
  getMyMemberProfile,
  type MyMemberProfile,
} from '../services/memberProfileService';

export interface UseMyMemberProfileResult {
  memberProfile: MyMemberProfile | null;
  loading: boolean;
  error: string | null;
}

export function useMyMemberProfile(memberId: string): UseMyMemberProfileResult {
  const [memberProfile, setMemberProfile] = useState<MyMemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const result = await getMyMemberProfile(memberId);

        if (!active) {
          return;
        }

        setMemberProfile(result);
        setError(null);
      } catch (loadError) {
        console.error('Error loading own member profile:', loadError);

        if (!active) {
          return;
        }

        setMemberProfile(null);
        setError('No pudimos cargar tu perfil.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [memberId]);

  return {
    memberProfile,
    loading,
    error,
  };
}
