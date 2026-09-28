import { useEffect, useState } from 'react';

import { getPublishedEvents } from '../services/eventService';
import type { Event } from '../types/event';

interface PublishedEventsState {
  events: Event[];
  loading: boolean;
  error: string | null;
}

export function usePublishedEvents(): PublishedEventsState {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getPublishedEvents()
      .then((records) => {
        if (active) {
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
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return {
    events,
    loading,
    error,
  };
}
