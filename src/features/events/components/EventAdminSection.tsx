import { Fragment, useCallback, useEffect, useState } from 'react';

import {
  listEventParticipations,
  type EventParticipationResult,
} from '../../members/services/memberParticipationService';
import type { Member } from '../../members/types/member';
import { getEvents } from '../services/eventService';
import type { Event } from '../types/event';
import { EventForm } from './EventForm';
import { EventParticipationsPanel } from './EventParticipationsPanel';

const statusLabels: Record<Event['status'], string> = {
  draft: 'Borrador',
  published: 'Publicado',
  cancelled: 'Cancelado',
  completed: 'Finalizado',
};

interface EventAdminSectionProps {
  members: Member[];
}

interface EventParticipationState {
  records: EventParticipationResult[];
  loaded: boolean;
  error: boolean;
}

type EventParticipationsByEvent = Record<string, EventParticipationState>;

async function loadParticipationStates(
  events: Event[],
): Promise<EventParticipationsByEvent> {
  const entries = await Promise.all(
    events.map(async (event) => {
      try {
        const records = await listEventParticipations(event.id);

        return [
          event.id,
          {
            records,
            loaded: true,
            error: false,
          },
        ] as const;
      } catch (loadError) {
        console.error(
          `Error loading participations for event ${event.id}:`,
          loadError,
        );

        return [
          event.id,
          {
            records: [],
            loaded: true,
            error: true,
          },
        ] as const;
      }
    }),
  );

  return Object.fromEntries(entries);
}

export function EventAdminSection({
  members,
}: EventAdminSectionProps) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [participationEventId, setParticipationEventId] =
    useState<string | null>(null);
  const [participationsByEvent, setParticipationsByEvent] =
    useState<EventParticipationsByEvent>({});

  const loadEvents = useCallback(async () => {
    try {
      const records = await getEvents();
      const participationStates = await loadParticipationStates(records);

      setEvents(records);
      setParticipationsByEvent(participationStates);
      setError(null);
    } catch (loadError) {
      console.error('Error loading events:', loadError);
      setError('No pudimos cargar los eventos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getEvents()
      .then(async (records) => {
        const participationStates =
          await loadParticipationStates(records);

        if (active) {
          setEvents(records);
          setParticipationsByEvent(participationStates);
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

  function updateEventParticipations(
    eventId: string,
    records: EventParticipationResult[],
  ) {
    setParticipationsByEvent((current) => ({
      ...current,
      [eventId]: {
        records,
        loaded: true,
        error: false,
      },
    }));
  }

  return (
    <section aria-labelledby="events-admin-heading">
      <h2 id="events-admin-heading">Eventos</h2>
      <p>Administrá actividades, encuentros y ediciones de Rosario Juega Rol.</p>

      <h3>Nuevo evento</h3>
      <EventForm onCreated={loadEvents} />

      <h3>Eventos registrados</h3>

      {loading && <p>Cargando eventos...</p>}
      {!loading && error && <p className="form-error">{error}</p>}
      {!loading && !error && events.length === 0 && (
        <p>No hay eventos registrados.</p>
      )}

      {!loading && !error && events.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">Evento</th>
              <th scope="col">Inicio</th>
              <th scope="col">Estado</th>
              <th scope="col">Tipo</th>
              <th scope="col">Participantes</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>

          <tbody>
            {events.map((event) => {
              const participationState = participationsByEvent[event.id];
              const participationCount =
                participationState?.records.length ?? 0;
              const isOpen = participationEventId === event.id;

              return (
                <Fragment key={event.id}>
                  <tr>
                    <td>{event.title}</td>
                    <td>{event.startsAt}</td>
                    <td>{statusLabels[event.status]}</td>
                    <td>
                      {event.isFlagship ? 'Rosario Juega Rol' : 'Evento'}
                    </td>

                    <td>
                      {!participationState?.loaded && 'Cargando...'}

                      {participationState?.loaded &&
                        participationState.error &&
                        'No disponible'}

                      {participationState?.loaded &&
                        !participationState.error &&
                        (participationCount === 1
                          ? '1 participante'
                          : `${participationCount} participantes`)}
                    </td>

                    <td>
                      <button
                        type="button"
                        disabled={
                          !participationState?.loaded ||
                          participationState.error
                        }
                        onClick={() =>
                          setParticipationEventId((current) =>
                            current === event.id ? null : event.id,
                          )
                        }
                      >
                        Ver participantes
                      </button>
                    </td>
                  </tr>

                  {isOpen && participationState && (
                    <tr>
                      <td colSpan={6}>
                        <EventParticipationsPanel
                          event={event}
                          members={members}
                          initialParticipations={
                            participationState.records
                          }
                          onParticipationsChange={(records) =>
                            updateEventParticipations(
                              event.id,
                              records,
                            )
                          }
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
