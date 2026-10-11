import { useState, type FormEvent } from 'react';

import { createEvent, updateEvent } from '../services/eventService';
import type { CreateEventInput, Event, EventStatus } from '../types/event';
import { DEFAULT_EVENT_TIME_ZONE } from '../utils/eventDateTime';

interface EventFormProps {
  onCreated: () => Promise<void>;
  event?: Event;
  onCancel?: () => void;
}

interface EventFormState {
  title: string;
  slug: string;
  summary: string;
  description: string;
  startsAt: string;
  endsAt: string;
  locationName: string;
  address: string;
  coverImageUrl: string;
  status: EventStatus;
  isFlagship: boolean;
}

const initialForm: EventFormState = {
  title: '',
  slug: '',
  summary: '',
  description: '',
  startsAt: '',
  endsAt: '',
  locationName: '',
  address: '',
  coverImageUrl: '',
  status: 'draft',
  isFlagship: false,
};

function createSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function EventForm({ onCreated, event, onCancel }: EventFormProps) {
  const [form, setForm] = useState<EventFormState>(() => event ? {
    title: event.title,
    slug: event.slug,
    summary: event.summary,
    description: event.description ?? '',
    startsAt: event.startsAt,
    endsAt: event.endsAt ?? '',
    locationName: event.locationName ?? '',
    address: event.address ?? '',
    coverImageUrl: event.coverImageUrl ?? '',
    status: event.status,
    isFlagship: event.isFlagship,
  } : initialForm);
  const [slugEdited, setSlugEdited] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();

    const title = form.title.trim();
    const slug = form.slug.trim();
    const summary = form.summary.trim();

    if (!title || !slug || !summary || !form.startsAt) {
      setError('Completá título, identificador, resumen y fecha de inicio.');
      return;
    }

    const input: CreateEventInput = {
      title,
      slug,
      summary,
      startsAt: form.startsAt,
      timeZone: DEFAULT_EVENT_TIME_ZONE,
      status: form.status,
      isFlagship: form.isFlagship,
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...(form.endsAt ? { endsAt: form.endsAt } : {}),
      ...(form.locationName.trim() ? { locationName: form.locationName.trim() } : {}),
      ...(form.address.trim() ? { address: form.address.trim() } : {}),
      ...(form.coverImageUrl.trim() ? { coverImageUrl: form.coverImageUrl.trim() } : {}),
    };

    try {
      setSubmitting(true);
      setError(null);

      if (event) {
        await updateEvent(event.id, input);
      } else {
        await createEvent(input);
        setForm(initialForm);
        setSlugEdited(false);
      }
      await onCreated();
      if (event) onCancel?.();
    } catch (submitError) {
      console.error('Error creating event:', submitError);
      setError(event ? 'No pudimos guardar los cambios.' : 'No pudimos crear el evento.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form id={event ? "sierpes-event-edit-form" : undefined} className="sierpes-event-form" onSubmit={handleSubmit}>
      <div className="sierpes-event-form__field">
        <label htmlFor="event-title">Título</label>
        <input
          id="event-title"
          type="text"
          value={form.title}
          onChange={(event) => {
            const title = event.target.value;

            setForm((current) => ({
              ...current,
              title,
              ...(!slugEdited ? { slug: createSlug(title) } : {}),
            }));
          }}
          disabled={submitting}
          required
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-slug">Identificador público</label>
        <input
          id="event-slug"
          type="text"
          value={form.slug}
          onChange={(event) => {
            setSlugEdited(true);
            setForm((current) => ({
              ...current,
              slug: createSlug(event.target.value),
            }));
          }}
          disabled={submitting || Boolean(event)}
          required
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-summary">Resumen</label>
        <textarea
          id="event-summary"
          value={form.summary}
          onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
          disabled={submitting}
          required
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-description">Descripción</label>
        <textarea
          id="event-description"
          value={form.description}
          onChange={(event) =>
            setForm((current) => ({ ...current, description: event.target.value }))
          }
          disabled={submitting}
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-starts-at">Inicio</label>
        <input
          id="event-starts-at"
          type="datetime-local"
          value={form.startsAt}
          onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))}
          disabled={submitting}
          required
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-ends-at">Finalización</label>
        <input
          id="event-ends-at"
          type="datetime-local"
          value={form.endsAt}
          onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))}
          disabled={submitting}
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-location">Lugar</label>
        <input
          id="event-location"
          type="text"
          value={form.locationName}
          onChange={(event) =>
            setForm((current) => ({ ...current, locationName: event.target.value }))
          }
          disabled={submitting}
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-address">Dirección</label>
        <input
          id="event-address"
          type="text"
          value={form.address}
          onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
          disabled={submitting}
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-cover">URL de portada</label>
        <input
          id="event-cover"
          type="url"
          value={form.coverImageUrl}
          onChange={(event) =>
            setForm((current) => ({ ...current, coverImageUrl: event.target.value }))
          }
          disabled={submitting}
        />
      </div>

      <div className="sierpes-event-form__field">
        <label htmlFor="event-status">Estado</label>
        <select
          id="event-status"
          value={form.status}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              status: event.target.value as EventStatus,
            }))
          }
          disabled={submitting}
        >
          <option value="draft">Borrador</option>
          <option value="published">Publicado</option>
          <option value="cancelled">Cancelado</option>
          <option value="completed">Finalizado</option>
        </select>
      </div>

      <label className="sierpes-event-form__checkbox">
        <input
          type="checkbox"
          checked={form.isFlagship}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              isFlagship: event.target.checked,
            }))
          }
          disabled={submitting}
        />
        Evento principal / Rosario Juega Rol
      </label>

      {error && <p className="form-error">{error}</p>}

      <div className={`sierpes-event-form__actions${event ? " sierpes-event-form__actions--modal" : ""}`}>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Guardando...' : event ? 'Guardar cambios' : 'Crear evento'}
        </button>
        {event && onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
