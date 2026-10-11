import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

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
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const modalRef = useRef<HTMLElement | null>(null);
  const editButtonsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  useLayoutEffect(() => {
    if (!editingEventId) return;

    const modal = modalRef.current;
    if (!modal) return;

    const returnButton = editButtonsRef.current.get(editingEventId);
    const selector = [
      'button:not(:disabled)',
      'input:not(:disabled)',
      'textarea:not(:disabled)',
      'select:not(:disabled)',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
    ].join(', ');

    const getFocusable = () =>
      Array.from(modal.querySelectorAll<HTMLElement>(selector))
        .filter((element) => element.getClientRects().length > 0);

    (getFocusable()[0] ?? modal).focus();

    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === 'Escape') {
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        setEditingEventId(null);
        return;
      }

      if (keyEvent.key !== 'Tab') return;

      const focusable = getFocusable();

      if (!focusable.length) {
        keyEvent.preventDefault();
        modal?.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (keyEvent.shiftKey) {
        if (active === first || !modal?.contains(active)) {
          keyEvent.preventDefault();
          last.focus();
        }
      } else if (active === last || !modal?.contains(active)) {
        keyEvent.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      if (returnButton?.isConnected) returnButton.focus();
    };
  }, [editingEventId]);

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
                        ref={(element) => {
                          if (element) {
                            editButtonsRef.current.set(event.id, element);
                          } else {
                            editButtonsRef.current.delete(event.id);
                          }
                        }}
                        onClick={() => {
                          setEditingEventId((current) => current === event.id ? null : event.id);
                          setParticipationEventId(null);
                        }}
                      >
                        {editingEventId === event.id ? 'Cerrar edición' : 'Editar'}
                      </button>{' '}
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

      {editingEventId && events.find((item) => item.id === editingEventId) && (
        <div
          className="sierpes-event-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setEditingEventId(null);
            }
          }}
        >
          <section
            ref={modalRef}
            tabIndex={-1}
            className="sierpes-event-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sierpes-event-modal-title"
          >
            <header className="sierpes-event-modal__header">
              <div>
                <span className="sierpes-event-modal__eyebrow">Administración / Eventos</span>
                <h3 id="sierpes-event-modal-title">Editar evento</h3>
              </div>
              <button
                type="button"
                className="sierpes-event-modal__close"
                onClick={() => setEditingEventId(null)}
                aria-label="Cerrar editor"
              >
                ×
              </button>
            </header>

            <div className="sierpes-event-modal__body">
              <EventForm
                key={editingEventId}
                event={events.find((item) => item.id === editingEventId)!}
                onCreated={loadEvents}
                onCancel={() => setEditingEventId(null)}
              />
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
