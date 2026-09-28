import { useEffect, useState } from 'react';

import { getEvents } from '../services/eventService';
import type { Event } from '../types/event';
import { EventForm } from './EventForm';

const statusLabels: Record<Event['status'], string> = {
  draft: 'Borrador',
  published: 'Publicado',
  cancelled: 'Cancelado',
  completed: 'Finalizado',
};

export function EventAdminSection() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadEvents() {
    try {
      const records = await getEvents();
      setEvents(records);
      setError(null);
    } catch (loadError) {
      console.error('Error loading events:', loadError);
      setError('No pudimos cargar los eventos.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    getEvents()
      .then((records) => {
        if (active) {
          setEvents(records);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        console.error('Error loading events:', loadError);

        if (active) {
          setError('No pudimos cargar los eventos.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-labelledby="events-admin-heading">
      <h2 id="events-admin-heading">Eventos</h2>
      <p>Administrá actividades, encuentros y ediciones de Rosario Juega Rol.</p>

      <h3>Nuevo evento</h3>
      <EventForm onCreated={loadEvents} />

      <h3>Eventos registrados</h3>

      {loading && <p>Cargando eventos...</p>}
      {!loading && error && <p className="form-error">{error}</p>}
      {!loading && !error && events.length === 0 && <p>No hay eventos registrados.</p>}

      {!loading && !error && events.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">Evento</th>
              <th scope="col">Inicio</th>
              <th scope="col">Estado</th>
              <th scope="col">Tipo</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>{event.title}</td>
                <td>{event.startsAt}</td>
                <td>{statusLabels[event.status]}</td>
                <td>{event.isFlagship ? 'Rosario Juega Rol' : 'Evento'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
