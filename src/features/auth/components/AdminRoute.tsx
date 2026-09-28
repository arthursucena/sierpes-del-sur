import { Navigate, Outlet } from 'react-router-dom';

import { useAccount } from '../hooks/useAccount';

export function AdminRoute() {
  const { account, loading, error } = useAccount();

  if (loading) {
    return <main className="page-shell">Verificando permisos...</main>;
  }

  if (error || !account || account.role !== 'admin') {
    return <Navigate to="/mi-legajo" replace />;
  }

  return <Outlet />;
}
