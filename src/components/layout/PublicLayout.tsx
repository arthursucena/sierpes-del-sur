import { NavLink, Outlet } from 'react-router-dom';

import { useAccount } from '../../features/auth/hooks/useAccount';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { signOutCurrentUser } from '../../features/auth/services/authService';

const navigation = [
  { to: '/nosotros', label: 'Nosotros' },
  { to: '/rosario-juega-rol', label: 'Rosario Juega Rol' },
  { to: '/eventos', label: 'Eventos' },
  { to: '/mesas', label: 'Mesas' },
  { to: '/merch', label: 'Merch' },
];

export function PublicLayout() {
  const { user, loading: authLoading } = useAuth();
  const { account, loading: accountLoading } = useAccount();

  const sessionLoading = authLoading || (Boolean(user) && accountLoading);

  return (
    <>
      <header className="site-header">
        <NavLink className="brand" to="/">
          Sierpes del Sur
        </NavLink>

        <nav aria-label="Navegación principal">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {!sessionLoading &&
          (account?.role === 'admin' ? (
            <div className="session-actions">
              <NavLink to="/admin">Administración</NavLink>
              <button type="button" onClick={() => void signOutCurrentUser()}>
                Cerrar sesión
              </button>
            </div>
          ) : user ? (
            <NavLink to="/mi-legajo">Mi legajo</NavLink>
          ) : (
            <NavLink to="/ingresar">Ingresar</NavLink>
          ))}
      </header>

      <Outlet />
    </>
  );
}
