import { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { usePublishedEvents } from '../features/events/hooks/usePublishedEvents';
import { formatEventDateTime } from '../features/events/utils/eventDateTime';
import type { Event } from '../features/events/types/event';

import '../styles/events.css';

function EventCard({ event }: { event: Event }) {
  return (
    <article className="sierpes-event-card">
      {event.coverImageUrl && (
        <div className="sierpes-event-image">
          <img src={event.coverImageUrl} alt="" loading="lazy" />
        </div>
      )}

      <div className="sierpes-event-card-content">
        <p className="sierpes-event-label">
          {event.isFlagship ? 'EVENTO PRINCIPAL' : 'SIERPES DEL SUR'}
        </p>

        <h3>{event.title}</h3>
        <p className="sierpes-event-summary">{event.summary}</p>

        <dl className="sierpes-event-details">
          <div>
            <dt>Cuándo</dt>
            <dd>{formatEventDateTime(event.startsAt)}</dd>
          </div>

          {event.locationName && (
            <div>
              <dt>Dónde</dt>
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

        {event.description && (
          <p className="sierpes-event-description">
            {event.description}
          </p>
        )}
        <Link
          className="sierpes-event-card-link"
          to={`/eventos/${encodeURIComponent(event.slug)}`}
        >
          Ver detalles ↗
        </Link>
      </div>
    </article>
  );
}

function compareEvents(a: Event, b: Event) {
  return a.startsAt.localeCompare(b.startsAt);
}

export function EventsPage() {
  const { events, loading, error } = usePublishedEvents();

  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const localNow = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Argentina/Cordoba',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(now).replace(' ', 'T');

    const upcomingEvents = events
      .filter((event) => event.startsAt >= localNow)
      .sort(compareEvents);

    const pastEvents = events
      .filter((event) => event.startsAt < localNow)
      .sort((a, b) => compareEvents(b, a));

    return { upcoming: upcomingEvents, past: pastEvents };
  }, [events]);

  const featured = upcoming.find((event) => event.isFlagship);
  const regularUpcoming = upcoming.filter((event) => event.id !== featured?.id);

  return (
    <main className="sierpes-events-page">
      <header className="sierpes-events-header">
        <p className="sierpes-events-kicker">
          SIERPES DEL SUR / ROSARIO
        </p>
        <h1>Historias que se viven <em>juntos.</em></h1>
        <p>
          Encuentros, jornadas y experiencias para compartir
          nuestra pasión por los juegos de rol.
        </p>
      </header>

      <div className="sierpes-events-content">
        {loading && (
          <p className="sierpes-events-message" role="status">
            Cargando eventos...
          </p>
        )}

        {!loading && error && (
          <p className="sierpes-events-message" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && (
          <>
            {featured && (
              <section aria-labelledby="featured-event-heading">
                <div className="sierpes-events-section-heading">
                  <p>EN PRIMER PLANO</p>
                  <h2 id="featured-event-heading">Evento destacado</h2>
                </div>
                <div className="sierpes-featured-event">
                  <EventCard event={featured} />
                </div>
              </section>
            )}

            <section aria-labelledby="upcoming-events-heading">
              <div className="sierpes-events-section-heading">
                <p>PRÓXIMAMENTE</p>
                <h2 id="upcoming-events-heading">Próximos encuentros</h2>
              </div>

              {regularUpcoming.length > 0 ? (
                <div className="sierpes-events-grid">
                  {regularUpcoming.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              ) : (
                <p className="sierpes-events-empty">
                  {featured
                    ? 'Por ahora no hay otros encuentros publicados.'
                    : 'Todavía no hay próximos eventos publicados.'}
                </p>
              )}
            </section>

            {past.length > 0 && (
              <section aria-labelledby="past-events-heading">
                <div className="sierpes-events-section-heading">
                  <p>NUESTRA HISTORIA</p>
                  <h2 id="past-events-heading">Encuentros anteriores</h2>
                </div>

                <div className="sierpes-events-grid">
                  {past.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
