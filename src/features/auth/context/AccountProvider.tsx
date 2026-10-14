import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '../hooks/useAuth';
import type { AccountLinkStatus, AuthenticatedUser } from '../types/auth';
import { AccountContext } from './AccountContext';

interface AccountProviderProps {
  children: ReactNode;
}

export function AccountProvider({ children }: AccountProviderProps) {
  const { user, loading: authLoading } = useAuth();

  const [account, setAccount] = useState<AuthenticatedUser | null>(null);
  const [linkStatus, setLinkStatus] = useState<AccountLinkStatus>('ready');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      if (authLoading) {
        return;
      }

      if (!user) {
        if (active) {
          setAccount(null);
          setLinkStatus('ready');
          setError(null);
          setLoading(false);
        }
        return;
      }

      if (!user.emailVerified) {
        if (active) {
          setAccount(null);
          setLinkStatus('unverified-email');
          setError(null);
          setLoading(false);
        }
        return;
      }

      try {
        setAccount(null);
        setLoading(true);
        setError(null);
        setLinkStatus('ready');

        const expectedUid = user.uid;
        const { getAccount } = await import('../services/accountService');
        if (!active) return;
        let accountRecord = await getAccount(expectedUid);

        if (!accountRecord) {
          const { linkCurrentAccount } = await import('../services/accountLinkService');
          if (!active) return;
          const linkingStatus = await linkCurrentAccount();

          if (!active) {
            return;
          }

          setLinkStatus(linkingStatus);

          if (linkingStatus !== 'linked' && linkingStatus !== 'visitor-created') {
            setAccount(null);
            return;
          }

          accountRecord = await getAccount(expectedUid);
        }

        if (!accountRecord) {
          throw new Error('Linked account could not be loaded');
        }

        if (active && user.uid === expectedUid) {
          setAccount(accountRecord);
          setLinkStatus('linked');
        }
      } catch (loadError) {
        console.error('Error loading or linking application account:', loadError);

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
      linkStatus,
      loading,
      error,
    }),
    [account, linkStatus, loading, error],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
