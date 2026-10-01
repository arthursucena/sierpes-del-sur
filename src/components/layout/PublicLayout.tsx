import { NavLink, Outlet } from 'react-router-dom';

import { useAuth } from '../../features/auth/hooks/useAuth';

const navigation = [
  { to: '/nosotros', label: 'Nosotros' },
  { to: '/rosario-juega-rol', label: 'Rosario Juega Rol' },
  { to: '/eventos', label: 'Eventos' },
  { to: '/mesas', label: 'Mesas' },
  { to: '/merch', label: 'Merch' },
];

export function PublicLayout() {
  const { user, loading } = useAuth();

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

        {!loading && (
          <NavLink to={user ? '/mi-legajo' : '/ingresar'}>
            {user ? 'Mi legajo' : 'Ingresar'}
          </NavLink>
        )}
      </header>

      <Outlet />
    </>
  );
}
