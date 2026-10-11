import '../../styles/navigation-fire.css';
import { NavLink, Outlet } from 'react-router-dom';

import { useAccount } from '../../features/auth/hooks/useAccount';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { signOutCurrentUser } from '../../features/auth/services/authService';

const navigation = [
  { to: '/nosotros', label: 'Nosotros' },
  { to: '/rosario-juega-rol', label: 'Rosario Juega Rol' },
  { to: '/eventos', label: 'Eventos' },
  { to: '/mesas', label: 'Mesas' },
  { to: '/biblioteca', label: 'Biblioteca' },
  { to: '/tienda', label: 'Tienda' },
];

export function PublicLayout() {
  const { user, loading: authLoading } = useAuth();
  const { account, loading: accountLoading } = useAccount();

  const sessionLoading = authLoading || (Boolean(user) && accountLoading);

  return (
    <>
      <header className="site-header">
        <NavLink className="brand" to="/">
          <img
            className="brand-logo"
            src="/images/sierpes-logo-oficial.png"
            alt=""
            width="33"
            height="38"
          />
          <span>Sierpes del Sur</span>
        </NavLink>

        <nav aria-label="Navegación principal">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? 'fire-nav-link is-active' : 'fire-nav-link'
              }
            >
              <span className="fire-nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {!sessionLoading &&
          (user ? (
            <div className="session-actions">
              {account?.memberId ? (
                <NavLink to="/mi-perfil">Mi perfil</NavLink>
              ) : null}

              {account?.role === 'admin' ? (
                <NavLink to="/admin">Administración</NavLink>
              ) : null}

              <button type="button" onClick={() => void signOutCurrentUser()}>
                Cerrar sesión
              </button>
            </div>
          ) : (
            <NavLink to="/ingresar">Ingresar</NavLink>
          ))}
      </header>

      <Outlet />
    </>
  );
}
