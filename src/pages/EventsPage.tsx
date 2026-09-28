import { usePublishedEvents } from '../features/events/hooks/usePublishedEvents';

function formatEventDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date);
}

export function EventsPage() {
  const { events, loading, error } = usePublishedEvents();

  return (
    <main className="page-shell">
      <p className="eyebrow">Sierpes del Sur</p>
      <h1>Eventos</h1>

      {loading && <p className="intro">Cargando eventos...</p>}

      {!loading && error && <p className="form-error">{error}</p>}

      {!loading && !error && events.length === 0 && (
        <p className="intro">No hay próximos eventos publicados por el momento.</p>
      )}

      {!loading && !error && events.length > 0 && (
        <section aria-label="Eventos publicados">
          {events.map((event) => (
            <article key={event.id}>
              <p className="eyebrow">{event.isFlagship ? 'Rosario Juega Rol' : 'Evento'}</p>

              <h2>{event.title}</h2>
              <p>{event.summary}</p>

              <dl>
                <div>
                  <dt>Inicio</dt>
                  <dd>{formatEventDate(event.startsAt)}</dd>
                </div>

                {event.locationName && (
                  <div>
                    <dt>Lugar</dt>
                    <dd>{event.locationName}</dd>
                  </div>
                )}
              </dl>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
