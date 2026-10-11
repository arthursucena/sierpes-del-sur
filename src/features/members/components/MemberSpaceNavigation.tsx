import { NavLink } from 'react-router-dom';

export function MemberSpaceNavigation() {
  return (
    <nav
      className="member-home__navigation"
      aria-label="Espacio de miembros"
    >
      <NavLink to="/mi-perfil" end>
        Mi perfil
      </NavLink>
      <NavLink to="/miembros" end>
        Miembros
      </NavLink>
    </nav>
  );
}
