import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '../hooks/useAuth';
import { getAccount } from '../services/accountService';
import type { AuthenticatedUser } from '../types/auth';
import { AccountContext } from './AccountContext';

interface AccountProviderProps {
  children: ReactNode;
}

export function AccountProvider({ children }: AccountProviderProps) {
  const { user, loading: authLoading } = useAuth();

  const [account, setAccount] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      if (authLoading) {
        return;
      }

      if (!user || !user.emailVerified) {
        if (active) {
          setAccount(null);
          setError(null);
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const accountRecord = await getAccount(user.uid);

        if (!accountRecord) {
          throw new Error('Authenticated user does not have an application account');
        }

        if (active) {
          setAccount(accountRecord);
        }
      } catch (loadError) {
        console.error('Error loading application account:', loadError);

        if (active) {
          setAccount(null);
          setError('No pudimos cargar tu cuenta.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAccount();

    return () => {
      active = false;
    };
  }, [user, authLoading]);

  const value = useMemo(
    () => ({
      account,
      loading,
      error,
    }),
    [account, loading, error],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
