import { useEffect, useState } from 'react';

import { getPublishedEvents } from '../services/eventService';
import type { Event } from '../types/event';

interface PublishedEventsState {
  events: Event[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function usePublishedEvents(): PublishedEventsState {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  function retry() {
    setLoading(true);
    setError(null);
    setAttempt((value) => value + 1);
  }

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) {
        setLoading(false);
        setError('La conexión está tardando más de lo esperado. Podés volver a intentar.');
      }
    }, 12000);

    getPublishedEvents()
      .then((records) => {
        if (active) {
          clearTimeout(timeout);
          setEvents(records);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        console.error('Error loading published events:', loadError);

        if (active) {
          setError('No pudimos cargar los eventos.');
        }
      })
      .finally(() => {
        if (active) {
          clearTimeout(timeout);
          setLoading(false);
        }
      });

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [attempt]);

  return {
    events,
    loading,
    error,
    retry,
  };
}
