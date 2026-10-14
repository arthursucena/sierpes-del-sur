import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { EventCalendarButton } from '../features/events/components/EventCalendarButton';
import { getPublishedEvents } from '../features/events/services/eventService';
import type { Event } from '../features/events/types/event';
import { formatEventDateTime } from '../features/events/utils/eventDateTime';

type DetailState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not-found' }
  | { status: 'ready'; event: Event };

export function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [state, setState] = useState<DetailState>({ status: 'loading' });

  useEffect(() => {
    let active = true;

    getPublishedEvents()
      .then((events) => {
        if (!active) return;

        const event = events.find((item) => item.slug === slug);

        setState(event ? { status: 'ready', event } : { status: 'not-found' });
      })
      .catch((error: unknown) => {
        console.error('Error loading event details:', error);

        if (active) {
          setState({ status: 'error' });
        }
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (state.status === 'loading') {
    return (
      <main className="page-shell event-detail-page">
        <p role="status">Cargando evento...</p>
      </main>
    );
  }

  if (state.status === 'error' || state.status === 'not-found') {
    return (
      <main className="page-shell event-detail-page">
        <h1>{state.status === 'error' ? 'No pudimos cargar el evento' : 'Evento no encontrado'}</h1>
        <p>
          {state.status === 'error'
            ? 'Intentá nuevamente más tarde.'
            : 'El evento no existe o no está publicado.'}
        </p>
        <Link to="/eventos">← Volver a eventos</Link>
      </main>
    );
  }

  const { event } = state;

  return (
    <main className="page-shell event-detail-page">
      <Link to="/eventos">← Todos los eventos</Link>

      <p className="eyebrow">
        {event.isFlagship ? 'EVENTO PRINCIPAL' : 'SIERPES DEL SUR / EVENTOS'}
      </p>

      <h1>{event.title}</h1>
      <p className="intro">{event.summary}</p>
      <EventCalendarButton event={event} />

      {event.coverImageUrl && (
        <img
          src={event.coverImageUrl}
          alt=""
          style={{ display: 'block', width: '100%', maxWidth: 960, height: 'auto' }}
        />
      )}

      <section aria-labelledby="event-description-heading">
        <h2 id="event-description-heading">Sobre el evento</h2>
        <p style={{ whiteSpace: 'pre-line' }}>{event.description || event.summary}</p>
      </section>

      <section aria-labelledby="event-information-heading">
        <h2 id="event-information-heading">Información</h2>

        <dl>
          <div>
            <dt>Inicio</dt>
            <dd>{formatEventDateTime(event.startsAt, event.timeZone)}</dd>
          </div>

          {event.endsAt && (
            <div>
              <dt>Finalización</dt>
              <dd>{formatEventDateTime(event.endsAt, event.timeZone)}</dd>
            </div>
          )}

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
      </section>

      <Link to="/eventos">← Volver a eventos</Link>
    </main>
  );
}
