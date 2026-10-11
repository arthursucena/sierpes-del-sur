import { Link } from 'react-router-dom';

import '../styles/home.css';

const destinations = [
  {
    number: '01',
    title: 'Mesas semanales',
    description: 'Encontrá tu próxima aventura y compartí una historia alrededor de la mesa.',
    href: '/mesas',
    action: 'Explorar mesas',
  },
  {
    number: '02',
    title: 'Eventos',
    description: 'Jornadas y encuentros para seguir construyendo nuestra comunidad.',
    href: '/eventos',
    action: 'Ver eventos',
  },
  {
    number: '03',
    title: 'Biblioteca',
    description: 'Manuales y recursos para descubrir nuevos mundos.',
    href: '/biblioteca',
    action: 'Entrar a la biblioteca',
  },
];

export function HomePage() {
  return (
    <main className="sierpes-landing">
      <section className="sierpes-hero" aria-labelledby="sierpes-hero-title">
        <div className="sierpes-scene" aria-hidden="true">
          <img
            className="sierpes-dragon"
            src="/images/sierpes-logo-oficial.png"
            alt=""
            draggable={false}
          />
          <div className="sierpes-scene-shade" />
        </div>

        <div className="sierpes-hero-content">
          <p className="sierpes-kicker">
            SIERPES DEL SUR <span>—</span> ROSARIO, ARGENTINA
          </p>

          <h1 id="sierpes-hero-title">
            Donde las historias
            <em> cobran vida.</em>
          </h1>

          <p className="sierpes-hero-description">
            Una comunidad de rol, infinitos mundos por descubrir
            y un lugar al que siempre volver.
          </p>

          <div className="sierpes-hero-actions">
            <Link className="sierpes-button-primary" to="/mesas">
              Encontrá tu mesa <span aria-hidden="true">↗</span>
            </Link>
            <Link className="sierpes-button-secondary" to="/nosotros">
              Conocé nuestra historia <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <div className="sierpes-hero-footer" aria-hidden="true">
          <span>IMAGINAR · CREAR · COMPARTIR</span>
          <span>EXPLORÁ SIERPES ↓</span>
        </div>
      </section>

      <section className="sierpes-discover" aria-labelledby="sierpes-discover-title">
        <div className="sierpes-discover-header">
          <p>LA COMUNIDAD / 001</p>
          <h2 id="sierpes-discover-title">La aventura continúa acá.</h2>
          <span>Un lugar para cada historia.</span>
        </div>

        <div className="sierpes-destinations">
          {destinations.map((item) => (
            <Link className="sierpes-destination" to={item.href} key={item.number}>
              <span className="sierpes-destination-number">{item.number}</span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <span className="sierpes-destination-action">{item.action}</span>
              </div>
              <span className="sierpes-destination-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="sierpes-community-chapter" aria-labelledby="community-title">
        <div className="sierpes-community-intro">
          <p className="sierpes-chapter-label">MÁS QUE UNA PARTIDA</p>
          <h2 id="community-title">
            Las historias empiezan en la mesa.
            <span> La comunidad las hace durar.</span>
          </h2>
          <p>
            Sierpes del Sur es un punto de encuentro para quienes disfrutan
            imaginar, crear personajes, compartir aventuras y descubrir
            nuevos mundos junto a otras personas.
          </p>
        </div>

        <div className="sierpes-community-grid">
          <article>
            <span>01 / JUGAR</span>
            <h3>Encontrá tu próxima mesa.</h3>
            <p>
              Explorá las mesas semanales y descubrí las aventuras
              que se están organizando.
            </p>
            <Link to="/mesas">Explorar mesas <span aria-hidden="true">↗</span></Link>
          </article>

          <article>
            <span>02 / ENCONTRARNOS</span>
            <h3>Compartí algo más que dados.</h3>
            <p>
              Jornadas, encuentros y eventos para vivir el rol
              también fuera de cada campaña.
            </p>
            <Link to="/eventos">Conocer eventos <span aria-hidden="true">↗</span></Link>
          </article>

          <article>
            <span>03 / DESCUBRIR</span>
            <h3>Siempre queda otro mundo.</h3>
            <p>
              Una biblioteca de manuales y recursos para seguir
              explorando nuevas historias.
            </p>
            <Link to="/biblioteca">Visitar biblioteca <span aria-hidden="true">↗</span></Link>
          </article>
        </div>
      </section>

      <section className="sierpes-final-chapter" aria-labelledby="sierpes-final-title">
        <div className="sierpes-final-inner">
          <p className="sierpes-chapter-label">SIERPES DEL SUR · ROSARIO</p>
          <h2 id="sierpes-final-title">
            Toda gran historia
            <em> empieza con un encuentro.</em>
          </h2>
          <p>
            No hace falta conocer todos los mundos para empezar
            a descubrir uno nuevo.
          </p>
          <div className="sierpes-final-actions">
            <Link to="/mesas">Descubrí las mesas <span aria-hidden="true">↗</span></Link>
            <Link to="/nosotros">Conocé Sierpes <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <span className="sierpes-final-signature">IMAGINAR · CREAR · COMPARTIR</span>
      </section>
    </main>
  );
}
