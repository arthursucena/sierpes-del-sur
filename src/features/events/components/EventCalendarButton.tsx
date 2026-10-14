import { useState } from 'react';
import type { Event } from '../types/event';
import { createEventCalendar } from '../utils/eventCalendar';
export function EventCalendarButton({ event }: { event: Event }) {
  const [error, setError] = useState<string | null>(null);
  function download() {
    try {
      const data = createEventCalendar(event);
      const url = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${event.slug.replace(/[^a-z0-9-]/gi, '') || 'sierpes-evento'}.ics`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError(null);
    } catch {
      setError('No pudimos generar el calendario de este evento.');
    }
  }
  return (
    <div className="event-calendar">
      <button type="button" onClick={download}>
        Agregar a mi calendario
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
