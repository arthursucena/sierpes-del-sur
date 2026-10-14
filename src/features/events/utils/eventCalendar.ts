import type { Event } from '../types/event';
import { isLocalEventDateTime, isOffsetEventDateTime } from './eventDateTime';

function calendarText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}
function foldLine(line: string): string {
  const lines: string[] = [];
  let current = '';
  for (const char of line) {
    if (new TextEncoder().encode(current + char).length > 75) {
      lines.push(current);
      current = ' ';
    }
    current += char;
  }
  lines.push(current);
  return lines.join('\r\n');
}

/** Floating local timestamps retain the event's named timezone in the calendar. */
export function createEventCalendar(event: Event, now = new Date()): string {
  if (
    (!isLocalEventDateTime(event.startsAt) && !isOffsetEventDateTime(event.startsAt)) ||
    (event.endsAt && !isLocalEventDateTime(event.endsAt) && !isOffsetEventDateTime(event.endsAt))
  )
    throw new Error('Invalid calendar date');
  if (event.timeZone !== 'UTC' && !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+$/.test(event.timeZone))
    throw new Error('Invalid timezone');
  try {
    new Intl.DateTimeFormat('es-AR', { timeZone: event.timeZone });
  } catch {
    throw new Error('Invalid timezone');
  }
  const calendarDate = (property: string, value: string) => {
    if (isLocalEventDateTime(value))
      return `${property};TZID=${event.timeZone}:${value.replace(/[-:]/g, '')}00`;
    return `${property}:${new Date(value)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '')}`;
  };
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sierpes del Sur//Encuentros//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${calendarText(event.id)}@sierpes-del-sur`,
    `DTSTAMP:${stamp}`,
    calendarDate('DTSTART', event.startsAt),
    ...(event.endsAt ? [calendarDate('DTEND', event.endsAt)] : []),
    `SUMMARY:${calendarText(event.title)}`,
    `DESCRIPTION:${calendarText(event.summary)}`,
    ...(event.locationName || event.address
      ? [`LOCATION:${calendarText([event.locationName, event.address].filter(Boolean).join(', '))}`]
      : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function isUpcomingEvent(event: Event, now = new Date()): boolean {
  if (
    event.status !== 'published' ||
    (!isLocalEventDateTime(event.startsAt) && !isOffsetEventDateTime(event.startsAt))
  )
    return false;
  if (isOffsetEventDateTime(event.startsAt))
    return new Date(event.startsAt).getTime() >= now.getTime();
  try {
    const localNow = new Intl.DateTimeFormat('sv-SE', {
      timeZone: event.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .format(now)
      .replace(' ', 'T');
    return event.startsAt >= localNow;
  } catch {
    return false;
  }
}
