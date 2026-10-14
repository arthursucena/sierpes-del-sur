const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export const DEFAULT_EVENT_TIME_ZONE = 'America/Argentina/Cordoba';

export function isLocalEventDateTime(value: string): boolean {
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);

  if (!match) {
    return false;
  }

  const [, year, month, day, hour, minute] = match;
  const yearNumber = Number(year);
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  const hourNumber = Number(hour);
  const minuteNumber = Number(minute);

  if (
    monthNumber < 1 ||
    monthNumber > 12 ||
    dayNumber < 1 ||
    hourNumber < 0 ||
    hourNumber > 23 ||
    minuteNumber < 0 ||
    minuteNumber > 59
  ) {
    return false;
  }

  const date = new Date(Date.UTC(yearNumber, monthNumber - 1, dayNumber));

  return (
    date.getUTCFullYear() === yearNumber &&
    date.getUTCMonth() === monthNumber - 1 &&
    date.getUTCDate() === dayNumber
  );
}

export function isOffsetEventDateTime(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    isLocalEventDateTime(value.slice(0, 16)) &&
    !Number.isNaN(new Date(value).getTime())
  );
}

export function formatEventDateTime(value: string, timeZone = DEFAULT_EVENT_TIME_ZONE): string {
  if (isOffsetEventDateTime(value)) {
    try {
      return new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'long',
        timeStyle: 'short',
        hourCycle: 'h23',
        timeZone,
      }).format(new Date(value));
    } catch {
      return value;
    }
  }
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);

  if (!match || !isLocalEventDateTime(value)) {
    return value;
  }

  const [, year, month, day, hour, minute] = match;

  const datePart = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));

  return `${datePart} a las ${hour}:${minute}`;
}
