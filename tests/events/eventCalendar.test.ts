import { describe, expect, it } from 'vitest';
import {
  createEventCalendar,
  isUpcomingEvent,
} from '../../src/features/events/utils/eventCalendar';
import { formatEventDateTime } from '../../src/features/events/utils/eventDateTime';
import type { Event } from '../../src/features/events/types/event';
const event: Event = {
  id: 'rjr',
  title: 'Encuentro; rol, mesas\nSegunda línea',
  slug: 'rjr',
  summary: 'Juegos',
  startsAt: '2026-10-13T18:00',
  timeZone: 'America/Argentina/Cordoba',
  status: 'published',
  isFlagship: true,
};
describe('event calendar', () => {
  it('handles legacy UTC records without floating them into the viewer timezone', () => {
    const legacy = { ...event, startsAt: '2026-10-13T21:00:00.000Z' };
    expect(isUpcomingEvent(legacy, new Date('2026-10-13T20:30:00Z'))).toBe(true);
    expect(createEventCalendar(legacy)).toContain('DTSTART:20261013T210000Z');
    expect(formatEventDateTime(legacy.startsAt, 'America/Argentina/Cordoba')).toContain('18:00');
    expect(formatEventDateTime('2026-10-13T18:00', 'Asia/Tokyo')).toContain('18:00');
  });

  it('preserves local timezone and escapes content instead of injecting ICS properties', () => {
    const data = createEventCalendar(event, new Date('2026-10-13T20:00:00Z'));
    expect(data).toContain('DTSTART;TZID=America/Argentina/Cordoba:20261013T180000');
    expect(data).toContain('SUMMARY:Encuentro\\; rol\\, mesas\\nSegunda línea');
    expect(data).toContain('DTSTAMP:20261013T200000Z');
  });
  it('uses local time when comparing future events', () => {
    expect(isUpcomingEvent(event, new Date('2026-10-13T20:30:00Z'))).toBe(true);
    expect(isUpcomingEvent(event, new Date('2026-10-13T21:01:00Z'))).toBe(false);
    expect(isUpcomingEvent({ ...event, status: 'cancelled' })).toBe(false);
  });
  it('rejects timezone and date injection', () => {
    expect(() => createEventCalendar({ ...event, timeZone: 'UTC\nBEGIN:VEVENT' })).toThrow();
    expect(() => createEventCalendar({ ...event, startsAt: 'bad' })).toThrow();
  });
  it('folds long text without splitting UTF-8 characters', () => {
    const data = createEventCalendar({ ...event, title: 'á'.repeat(100) });
    expect(data.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(
      true,
    );
    expect(data).not.toContain('�');
  });
});
