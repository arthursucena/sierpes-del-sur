import { describe, expect, it } from 'vitest';

import type { IsoWeekday } from '../types/weeklyTable';
import { formatWeeklyTableDay, formatWeeklyTableSchedule } from './weeklyTableSchedule';

describe('weeklyTableSchedule', () => {
  it('formatea los siete días usando la convención ISO', () => {
    const expected: Array<[IsoWeekday, string]> = [
      [1, 'lunes'],
      [2, 'martes'],
      [3, 'miércoles'],
      [4, 'jueves'],
      [5, 'viernes'],
      [6, 'sábado'],
      [7, 'domingo'],
    ];

    for (const [weekday, label] of expected) {
      expect(formatWeeklyTableDay(weekday)).toBe(label);
    }
  });

  it('combina el día y la hora de una mesa semanal', () => {
    expect(formatWeeklyTableSchedule(3, '20:30')).toBe('miércoles · 20:30');
  });

  it('acepta los límites válidos del día', () => {
    expect(formatWeeklyTableSchedule(1, '00:00')).toBe('lunes · 00:00');
    expect(formatWeeklyTableSchedule(7, '23:59')).toBe('domingo · 23:59');
  });

  it('rechaza horarios fuera del formato HH:mm', () => {
    expect(() => formatWeeklyTableSchedule(3, '8:30')).toThrow(
      'Weekly table start time must use HH:mm format',
    );
    expect(() => formatWeeklyTableSchedule(3, '24:00')).toThrow(
      'Weekly table start time must use HH:mm format',
    );
    expect(() => formatWeeklyTableSchedule(3, '20:60')).toThrow(
      'Weekly table start time must use HH:mm format',
    );
  });
});
