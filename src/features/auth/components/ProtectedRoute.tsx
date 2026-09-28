import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <main className="page-shell">Cargando...</main>;
  }

  if (!user) {
    return <Navigate to="/ingresar" replace state={{ from: location }} />;
  }

  if (!user.emailVerified) {
    return <Navigate to="/verificar-correo" replace />;
  }

  return <Outlet />;
}
