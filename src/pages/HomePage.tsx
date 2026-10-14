import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import '../styles/home.css';
const ClubActivity = lazy(() =>
  import('../components/public/ClubActivity').then((module) => ({ default: module.ClubActivity })),
);
import { FirstGameGuide } from '../components/public/FirstGameGuide';

const paths = [
  {
    title: 'Quiero jugar.',
    label: 'Mesas semanales',
    description:
      'Sistema, horario, director de juego y lugares disponibles. Elegí una propuesta y solicitá tu reserva.',
    href: '/mesas',
    action: 'Ver mesas abiertas',
  },
  {
    title: 'Quiero encontrarme.',
    label: 'Eventos y jornadas',
    description: 'Consultá los encuentros del club y conocé Rosario Juega Rol.',
    href: '/eventos',
    action: 'Ver próximos eventos',
  },
  {
    title: 'Busco un manual.',
    label: 'Biblioteca',
    description: 'Buscá reglamentos y aventuras por título, autor o sistema de juego.',
    href: '/biblioteca',
    action: 'Explorar el catálogo',
  },
];

export function HomePage() {
  return (
    <main className="club-home">
      <section className="club-cover" aria-labelledby="club-title">
        <div className="club-cover-meta">
          <p>CLUB DE JUEGOS DE ROL</p>
          <p>ROSARIO, ARGENTINA</p>
        </div>
        <div className="club-cover-grid">
          <div className="club-cover-copy">
            <h1 id="club-title">
              <span>Una mesa.</span>
              <span>
                <em>Muchos mundos.</em>
              </span>
            </h1>
            <p className="club-cover-statement">
              Jugamos rol.
              <br />
              Nos encontramos en Rosario.
            </p>
            <div className="club-cover-actions">
              <Link viewTransition className="club-primary" to="/mesas">
                Encontrá una mesa
              </Link>
              <Link viewTransition className="club-text-link" to="/nosotros">
                Conocé el club
              </Link>
            </div>
          </div>
          <figure className="club-anniversary">
            <img
              src="/images/sierpes-20-anos-recorte.png"
              alt="Dado conmemorativo de Sierpes del Sur: 20 años"
              width="1271"
              height="1238"
            />
          </figure>
        </div>
        <div className="club-cover-bottom">
          <a href="#club-participar">¿Qué querés jugar?</a>
        </div>
      </section>

      <section className="club-paths" id="club-participar" aria-labelledby="club-paths-title">
        <div className="club-section-label">
          <span>EN EL CLUB</span>
          <h2 id="club-paths-title">Pasá. Hay mucho por jugar.</h2>
        </div>
        <div className="club-path-list">
          {paths.map((path) => (
            <Link viewTransition className="club-path" to={path.href} key={path.href}>
              <div className="club-path-heading">
                <span>{path.label}</span>
                <h3>{path.title}</h3>
              </div>
              <p>{path.description}</p>
              <span className="club-path-action">{path.action}</span>
            </Link>
          ))}
        </div>
      </section>

      <Suspense
        fallback={
          <section className="club-activity">
            <p role="status">Consultando la actividad del club...</p>
          </section>
        }
      >
        <ClubActivity />
      </Suspense>
      <FirstGameGuide />

      <section className="club-rjr" aria-labelledby="club-rjr-title">
        <span className="club-label">EL ENCUENTRO ANUAL</span>
        <div>
          <h2 id="club-rjr-title">
            Rosario
            <br />
            Juega Rol.
          </h2>
          <p>
            El encuentro del club dedicado a los juegos de rol.
            <br />
            Los detalles de la próxima edición se publican en su página.
          </p>
          <Link viewTransition className="club-primary" to="/rosario-juega-rol">
            Conocer Rosario Juega Rol
          </Link>
        </div>
        <span className="club-rjr-type" aria-hidden="true">
          RJR
        </span>
      </section>
    </main>
  );
}
