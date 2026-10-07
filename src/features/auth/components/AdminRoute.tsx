import { Navigate, Outlet } from 'react-router-dom';

import { useAccount } from '../hooks/useAccount';
import { useAuth } from '../hooks/useAuth';
import { decideAdminRouteAccess } from '../utils/decideAdminRouteAccess';

export function AdminRoute() {
  const { user, loading: authLoading } = useAuth();
  const { account, loading: accountLoading, error } = useAccount();

  const decision = decideAdminRouteAccess({
    userUid: user?.uid ?? null,
    authLoading,
    account,
    accountLoading,
    error,
  });

  if (decision === 'loading') {
    return <main className="page-shell">Verificando permisos...</main>;
  }

  if (decision === 'redirect') {
    return <Navigate to="/mi-legajo" replace />;
  }

  return <Outlet />;
}
