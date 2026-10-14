import '../../styles/public-layout.css';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router-dom';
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
    <div className="public-site">
      <a className="skip-content" href="#site-content">
        Ir al contenido
      </a>
      <header className="site-header">
        <NavLink viewTransition className="brand" to="/">
          <img
            className="brand-logo"
            src="/images/sierpes-dragon-transparent.png"
            alt=""
            width="33"
            height="38"
          />
          <span>Sierpes del Sur</span>
        </NavLink>
        <nav id="site-navigation" className="site-navigation" aria-label="Navegación principal">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'site-nav-link is-active' : 'site-nav-link')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={`site-session${user ? ' site-session--authenticated' : ''}`}>
          {!sessionLoading &&
            (user ? (
              <div className="session-actions">
                {account?.memberId ? (
                  <NavLink viewTransition to="/mi-perfil">
                    Mi perfil
                  </NavLink>
                ) : null}
                {account?.role === 'admin' ? (
                  <NavLink viewTransition to="/admin">
                    Administración
                  </NavLink>
                ) : null}
                <button type="button" onClick={() => void signOutCurrentUser()}>
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <NavLink viewTransition className="site-login" to="/ingresar">
                Ingresar
              </NavLink>
            ))}
        </div>
      </header>
      <div id="site-content" tabIndex={-1}>
        <Outlet />
      </div>
      <footer className="site-footer">
        <div className="site-footer-intro">
          <Link viewTransition className="brand" to="/">
            <img
              className="brand-logo"
              src="/images/sierpes-dragon-transparent.png"
              alt=""
              width="33"
              height="38"
            />
            <span>Sierpes del Sur</span>
          </Link>
          <p>
            Juegos de rol.
            <br />
            En Rosario.
          </p>
          <span>Comunidad de juegos de rol · Rosario, Argentina</span>
        </div>
        <nav aria-label="Explorar el club" className="site-footer-links">
          <span>EXPLORÁ EL CLUB</span>
          {navigation.map((item) => (
            <Link viewTransition key={item.to} to={item.to}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="site-footer-start">
          <span>JUGÁ EN EL CLUB</span>
          <h2>¿Buscás una partida?</h2>
          <p>Revisá las mesas semanales y solicitá tu lugar.</p>
          <Link viewTransition to="/mesas">
            Encontrá tu mesa
          </Link>
        </div>
        <div className="site-footer-bottom">
          <span>Sierpes del Sur · {new Date().getFullYear()}</span>
          <span>IMAGINAR · CREAR · COMPARTIR</span>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
