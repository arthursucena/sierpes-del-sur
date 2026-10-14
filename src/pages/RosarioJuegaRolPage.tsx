import { Link } from 'react-router-dom';

import { usePublishedEvents } from '../features/events/hooks/usePublishedEvents';
import { formatEventDateTime } from '../features/events/utils/eventDateTime';

import '../styles/rosario-juega-rol.css';

const EVENT_SLUG = 'rosario-juega-rol';

export function RosarioJuegaRolPage() {
  const { events, loading, error } = usePublishedEvents();

  const event = events.find((item) => item.slug === EVENT_SLUG);

  return (
    <main className="rjr-page">
      <section className="rjr-hero" aria-labelledby="rjr-title">
        <div className="rjr-hero-content">
          <p className="rjr-eyebrow">SIERPES DEL SUR · ROSARIO</p>

          <h1 id="rjr-title">
            Rosario
            <span>Juega Rol.</span>
          </h1>

          <p className="rjr-intro">
            Un punto de encuentro para quienes viven historias, descubren mundos y comparten la
            pasión por los juegos de rol.
          </p>

          <div className="rjr-actions">
            <a href="#rjr-info" className="rjr-primary">
              Conocé el encuentro <span aria-hidden="true">↗</span>
            </a>
            <Link to="/eventos" className="rjr-secondary">
              Explorar eventos
            </Link>
          </div>
        </div>

        <div className="rjr-art">
          <img className="rjr-logo" src="/images/rosario-juega-rol-logo-transparente.png"
            alt="Rosario Juega Rol — 20 aniversario, Rol… for ever"
            width={1254} height={1254} />
        </div>
      </section>

      <section id="rjr-info" className="rjr-info" aria-labelledby="rjr-info-title">
        <div className="rjr-info-heading">
          <p className="rjr-eyebrow">EL ENCUENTRO</p>
          <h2 id="rjr-info-title">
            Cada mesa abre <em>un mundo nuevo.</em>
          </h2>
        </div>

        <div className="rjr-info-content">
          <p>
            Rosario Juega Rol celebra el juego compartido, la imaginación y las historias que nacen
            alrededor de una mesa.
          </p>
          <p>
            Desde tu primera aventura hasta tu próxima gran campaña: el punto de partida es
            encontrarnos.
          </p>
        </div>
      </section>

      <section className="rjr-event-section" aria-labelledby="rjr-event-title">
        <div className="rjr-section-top">
          <div>
            <p className="rjr-eyebrow">INFORMACIÓN DEL EVENTO</p>
            <h2 id="rjr-event-title">El próximo capítulo.</h2>
          </div>
        </div>

        {loading && (
          <p className="rjr-message" role="status">
            Consultando información...
          </p>
        )}

        {!loading && error && (
          <p className="rjr-message" role="alert">
            No pudimos cargar la información del evento.
          </p>
        )}

        {!loading && !error && event && (
          <article className="rjr-event-card">
            {event.coverImageUrl && (
              <img className="rjr-event-cover" src={event.coverImageUrl} alt="" loading="lazy" />
            )}
            <div className="rjr-event-details">
              <p className="rjr-eyebrow">EDICIÓN PUBLICADA</p>
              <h3>{event.title}</h3>
              <p>{event.summary}</p>
              <dl>
                <div>
                  <dt>Fecha y hora</dt>
                  <dd>{formatEventDateTime(event.startsAt, event.timeZone)}</dd>
                </div>
                {event.locationName && (
                  <div>
                    <dt>Lugar</dt>
                    <dd>{event.locationName}</dd>
                  </div>
                )}
                {event.address && (
                  <div>
                    <dt>Dirección</dt>
                    <dd>{event.address}</dd>
                  </div>
                )}
              </dl>
              <Link
                className="rjr-primary rjr-event-link"
                to={`/eventos/${encodeURIComponent(event.slug)}`}
              >
                Ver información completa <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </article>
        )}

        {!loading && !error && !event && (
          <div className="rjr-empty">
            <p>Los detalles de la próxima edición se publicarán acá.</p>
            <Link to="/eventos">Mientras tanto, descubrí nuestros eventos ↗</Link>
          </div>
        )}
      </section>

      <section className="rjr-closing">
        <p className="rjr-eyebrow">SIERPES DEL SUR</p>
        <h2>
          Tu próxima historia <em>empieza acá.</em>
        </h2>
        <Link to="/eventos" className="rjr-secondary">
          Ver todos los encuentros ↗
        </Link>
      </section>
    </main>
  );
}
