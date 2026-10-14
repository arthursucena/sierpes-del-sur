import { isUpcomingEvent } from '../features/events/utils/eventCalendar';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { usePublishedEvents } from '../features/events/hooks/usePublishedEvents';
import {
  DEFAULT_EVENT_TIME_ZONE,
  isLocalEventDateTime,
  isOffsetEventDateTime,
  formatEventDateTime,
} from '../features/events/utils/eventDateTime';
import type { Event } from '../features/events/types/event';

import '../styles/events.css';

function EventCard({ event }: { event: Event }) {
  const date = isLocalEventDateTime(event.startsAt)
    ? new Date(`${event.startsAt}:00Z`)
    : isOffsetEventDateTime(event.startsAt)
      ? new Date(event.startsAt)
      : null;
  let dateParts: Intl.DateTimeFormatPart[] = [];
  if (date) {
    try {
      dateParts = new Intl.DateTimeFormat('es-AR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        weekday: 'short',
        timeZone: isLocalEventDateTime(event.startsAt)
          ? 'UTC'
          : event.timeZone || DEFAULT_EVENT_TIME_ZONE,
      }).formatToParts(date);
    } catch {
      /* The full date remains available if the event timezone is invalid. */
    }
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    dateParts.find((entry) => entry.type === type)?.value;
  return (
    <article className="sierpes-event-card">
      {event.coverImageUrl && (
        <div className="sierpes-event-image">
          <img src={event.coverImageUrl} alt="" loading="lazy" />
        </div>
      )}

      <div className="sierpes-event-date" aria-hidden="true">
        {dateParts.length > 0 ? (
          <>
            <span className="sierpes-event-date__weekday">{part('weekday')}</span>
            <strong>{part('day')}</strong>
            <span className="sierpes-event-date__month">{part('month')}</span>
            <span className="sierpes-event-date__year">{part('year')}</span>
          </>
        ) : (
          <span>EVENTO</span>
        )}
      </div>
      <div className="sierpes-event-card-content">
        <p className="sierpes-event-label">
          {event.isFlagship ? 'EVENTO PRINCIPAL' : 'ENCUENTRO DEL CLUB'}
        </p>

        <h3>{event.title}</h3>
        <p className="sierpes-event-summary">{event.summary}</p>

        <dl className="sierpes-event-details">
          <div>
            <dt>Cuándo</dt>
            <dd>{formatEventDateTime(event.startsAt, event.timeZone)}</dd>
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

        <Link className="sierpes-event-card-link" to={`/eventos/${encodeURIComponent(event.slug)}`}>
          Ver el encuentro
        </Link>
      </div>
    </article>
  );
}

function compareEvents(a: Event, b: Event) {
  return a.startsAt.localeCompare(b.startsAt);
}

export function EventsPage() {
  const { events, loading, error, retry } = usePublishedEvents();

  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const upcomingEvents = events
      .filter((event) => isUpcomingEvent(event, now))
      .sort(compareEvents);
    const pastEvents = events
      .filter((event) => !isUpcomingEvent(event, now))
      .sort((a, b) => compareEvents(b, a));

    return { upcoming: upcomingEvents, past: pastEvents };
  }, [events]);

  const featured = upcoming.find((event) => event.isFlagship);
  const regularUpcoming = upcoming.filter((event) => event.id !== featured?.id);

  return (
    <main className="sierpes-events-page">
      <header className="sierpes-events-header">
        <p className="sierpes-events-kicker">SIERPES DEL SUR / ROSARIO</p>
        <h1>
          Encuentros <em>del club.</em>
        </h1>
        <p>
          Jornadas y partidas organizadas por Sierpes del Sur. Consultá las fechas y la información
          de cada encuentro.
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

        {!loading && error && (
          <button className="club-retry" type="button" onClick={retry}>
            Volver a intentar
          </button>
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
