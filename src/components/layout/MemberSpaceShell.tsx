import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import '../../styles/member-space.css';

const memberNavigation = [
  { to: '/mi-perfil', label: 'Mi perfil' },
  { to: '/mi-legajo', label: 'Mi legajo' },
  { to: '/miembros', label: 'Miembros' },
  { to: '/campanas', label: 'Campañas' },
];

interface MemberSpaceShellProps {
  isAdmin?: boolean;
  onSignOut: () => void;
  children: ReactNode;
}
export function MemberSpaceShell({ isAdmin, onSignOut, children }: MemberSpaceShellProps) {
  const { pathname } = useLocation();
  return (
    <div
      className={
        pathname === '/admin' ? 'member-space member-space--administration' : 'member-space'
      }
    >
      <header className="member-space__header">
        <NavLink to="/" className="member-space__brand" aria-label="Sierpes del Sur — inicio">
          <img src="/images/sierpes-dragon-transparent.png" alt="" width="33" height="38" />
          <span className="member-space__brand-text">
            <strong>Sierpes del Sur</strong>
            <span>Área de miembros</span>
          </span>
        </NavLink>

        <nav className="member-space__navigation" aria-label="Área de miembros">
          {memberNavigation.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                isActive ? 'member-space__link is-active' : 'member-space__link'
              }
            >
              {label}
            </NavLink>
          ))}

          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                isActive ? 'member-space__link is-active' : 'member-space__link'
              }
            >
              Administración
            </NavLink>
          )}
        </nav>

        <div className="member-space__actions">
          <button className="member-space__signout" type="button" onClick={onSignOut}>
            Cerrar sesión
          </button>
        </div>
      </header>

      {children}
    </div>
  );
}
