import type { IsoWeekday } from '../types/weeklyTable';

const WEEKDAY_LABELS: Record<IsoWeekday, string> = {
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábado',
  7: 'domingo',
};

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function formatWeeklyTableDay(weekday: IsoWeekday): string {
  return WEEKDAY_LABELS[weekday];
}

export function formatWeeklyTableSchedule(weekday: IsoWeekday, startsAt: string): string {
  if (!LOCAL_TIME_PATTERN.test(startsAt)) {
    throw new Error('Weekly table start time must use HH:mm format');
  }

  return `${formatWeeklyTableDay(weekday)} · ${startsAt}`;
}
