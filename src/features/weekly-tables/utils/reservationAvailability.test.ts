import { describe, expect, it } from 'vitest';

import type { TableReservation } from '../types/tableReservation';
import {
  countConfirmedReservations,
  getAvailableSeats,
  hasAvailableSeats,
  isWeeklyTableFull,
} from './reservationAvailability';

function reservation(id: string, status: TableReservation['status']): TableReservation {
  return {
    id,
    weeklyTableId: 'table-1',
    requester: { type: 'member', memberId: `member-${id}` },
    status,
    createdAt: '2026-09-28T20:00:00.000Z',
  };
}

describe('reservationAvailability', () => {
  it('cuenta solamente reservas confirmadas', () => {
    const reservations = [
      reservation('1', 'confirmed'),
      reservation('2', 'pending'),
      reservation('3', 'waitlisted'),
      reservation('4', 'cancelled'),
      reservation('5', 'confirmed'),
    ];
    expect(countConfirmedReservations(reservations)).toBe(2);
  });

  it('calcula disponibilidad desde el agregado confirmado', () => {
    expect(getAvailableSeats(6, 2)).toBe(4);
  });

  it('representa correctamente el último lugar disponible', () => {
    expect(getAvailableSeats(6, 5)).toBe(1);
    expect(hasAvailableSeats(6, 5)).toBe(true);
    expect(isWeeklyTableFull(6, 5)).toBe(false);
  });

  it('considera completa una mesa cuando alcanza su capacidad', () => {
    expect(getAvailableSeats(6, 6)).toBe(0);
    expect(hasAvailableSeats(6, 6)).toBe(false);
    expect(isWeeklyTableFull(6, 6)).toBe(true);
  });

  it('rechaza capacidades inválidas', () => {
    expect(() => getAvailableSeats(0, 0)).toThrow(
      'Weekly table capacity must be a positive integer',
    );
    expect(() => getAvailableSeats(2.5, 0)).toThrow(
      'Weekly table capacity must be a positive integer',
    );
  });

  it('rechaza contadores confirmados inválidos', () => {
    expect(() => getAvailableSeats(6, -1)).toThrow(
      'Weekly table confirmed count must be an integer within capacity',
    );
    expect(() => getAvailableSeats(6, 1.5)).toThrow(
      'Weekly table confirmed count must be an integer within capacity',
    );
    expect(() => getAvailableSeats(6, 7)).toThrow(
      'Weekly table confirmed count must be an integer within capacity',
    );
  });
});
