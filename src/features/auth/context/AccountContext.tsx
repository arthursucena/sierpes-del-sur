import { createContext } from 'react';

import type { AccountLinkStatus, AuthenticatedUser } from '../types/auth';

export interface AccountContextValue {
  account: AuthenticatedUser | null;
  linkStatus: AccountLinkStatus;
  loading: boolean;
  error: string | null;
}

export const AccountContext = createContext<AccountContextValue | undefined>(undefined);
