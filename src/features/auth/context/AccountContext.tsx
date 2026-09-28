import { createContext } from 'react';

import type { AuthenticatedUser } from '../types/auth';

export interface AccountContextValue {
  account: AuthenticatedUser | null;
  loading: boolean;
  error: string | null;
}

export const AccountContext = createContext<AccountContextValue | undefined>(undefined);
