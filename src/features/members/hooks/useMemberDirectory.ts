import { useEffect, useState } from 'react';

import {
  listMemberProfiles,
  type MemberDirectoryEntry,
} from '../services/memberProfileService';

export interface UseMemberDirectoryResult {
  members: MemberDirectoryEntry[];
  loading: boolean;
  error: string | null;
}

export function useMemberDirectory(): UseMemberDirectoryResult {
  const [members, setMembers] = useState<MemberDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDirectory() {
      try {
        const result = await listMemberProfiles();

        if (!active) {
          return;
        }

        setMembers(result);
        setError(null);
      } catch (loadError) {
        console.error('Error loading member directory:', loadError);

        if (!active) {
          return;
        }

        setMembers([]);
        setError('No pudimos cargar los miembros.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDirectory();

    return () => {
      active = false;
    };
  }, []);

  return {
    members,
    loading,
    error,
  };
}
