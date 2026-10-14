import { isUpcomingEvent } from '../../features/events/utils/eventCalendar';
import { Link } from 'react-router-dom';
import { usePublicWeeklyTables } from '../../features/weekly-tables/hooks/usePublicWeeklyTables';
import { usePublishedEvents } from '../../features/events/hooks/usePublishedEvents';
import { WeeklyTableSheet } from '../../features/weekly-tables/components/WeeklyTableSheet';
import { formatEventDateTime } from '../../features/events/utils/eventDateTime';

export function ClubActivity() {
  const tables = usePublicWeeklyTables();
  const events = usePublishedEvents();
  const upcoming = events.events
    .filter((event) => isUpcomingEvent(event))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 2);
  return (
    <section className="club-activity" aria-labelledby="club-activity-title">
      <header className="club-section-label">
        <span>EL CLUB, AHORA</span>
        <h2 id="club-activity-title">Hay partidas por delante.</h2>
      </header>
      <div className="club-activity__grid">
        <div>
          <h3>Mesas abiertas</h3>
          {tables.loading ? (
            <p role="status">Consultando las mesas del club...</p>
          ) : tables.error ? (
            <div>
              <p role="alert">{tables.error}</p>
              <button className="club-retry" type="button" onClick={tables.retry}>
                Volver a intentar
              </button>
            </div>
          ) : tables.weeklyTables.length === 0 ? (
            <p>No hay mesas publicadas por el momento.</p>
          ) : (
            <div className="club-table-sheets">
              {tables.weeklyTables.slice(0, 3).map((table) => (
                <WeeklyTableSheet table={table} key={table.id}>
                  <Link viewTransition className="weekly-card__button" to="/mesas">
                    Consultar la mesa
                  </Link>
                </WeeklyTableSheet>
              ))}
            </div>
          )}
          <Link viewTransition className="club-text-link" to="/mesas">
            Consultar todas las mesas
          </Link>
        </div>
        <div>
          <h3>Próximos encuentros</h3>
          {events.loading ? (
            <p role="status">Consultando los encuentros...</p>
          ) : events.error ? (
            <div>
              <p role="alert">{events.error}</p>
              <button className="club-retry" type="button" onClick={events.retry}>
                Volver a intentar
              </button>
            </div>
          ) : upcoming.length === 0 ? (
            <p>La próxima fecha todavía no está publicada.</p>
          ) : (
            upcoming.map((event) => (
              <Link
                viewTransition
                className="club-live-event"
                key={event.id}
                to={`/eventos/${event.slug}`}
              >
                {event.coverImageUrl && <img src={event.coverImageUrl} alt="" loading="lazy" />}
                <span>{formatEventDateTime(event.startsAt, event.timeZone)}</span>
                <h4>{event.title}</h4>
                {event.locationName && <p>{event.locationName}</p>}
              </Link>
            ))
          )}
          <Link viewTransition className="club-text-link" to="/eventos">
            Explorar los encuentros
          </Link>
        </div>
      </div>
    </section>
  );
}
