import type { AppRole } from '../types/auth';

export type AdminRouteDecision = 'loading' | 'allow' | 'redirect';

export interface AdminRouteAccount {
  uid: string;
  role: AppRole;
}

export interface DecideAdminRouteAccessInput {
  userUid: string | null;
  authLoading: boolean;
  account: AdminRouteAccount | null;
  accountLoading: boolean;
  error: string | null;
}

export function decideAdminRouteAccess({
  userUid,
  authLoading,
  account,
  accountLoading,
  error,
}: DecideAdminRouteAccessInput): AdminRouteDecision {
  if (
    authLoading ||
    accountLoading ||
    (userUid !== null && account !== null && account.uid !== userUid)
  ) {
    return 'loading';
  }

  if (
    error !== null ||
    userUid === null ||
    account === null ||
    account.uid !== userUid ||
    account.role !== 'admin'
  ) {
    return 'redirect';
  }

  return 'allow';
}
