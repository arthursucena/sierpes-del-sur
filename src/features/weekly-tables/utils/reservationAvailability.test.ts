import { describe, expect, it } from 'vitest';

import type { TableReservation } from '../types/tableReservation';
import {
  canConfirmReservation,
  countConfirmedReservations,
  getAvailableSeats,
  hasAvailableSeat,
} from './reservationAvailability';

function reservation(id: string, status: TableReservation['status']): TableReservation {
  return {
    id,
    weeklyTableId: 'table-1',
    requester: {
      type: 'member',
      memberId: `member-${id}`,
    },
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

  it('calcula lugares disponibles desde la capacidad', () => {
    const reservations = [reservation('1', 'confirmed'), reservation('2', 'confirmed')];

    expect(getAvailableSeats(6, reservations)).toBe(4);
  });

  it('considera completa una mesa sin lugares disponibles', () => {
    const reservations = [reservation('1', 'confirmed'), reservation('2', 'confirmed')];

    expect(hasAvailableSeat(2, reservations)).toBe(false);
    expect(canConfirmReservation(2, reservations)).toBe(false);
  });

  it('permite confirmar cuando todavía existe capacidad', () => {
    const reservations = [reservation('1', 'confirmed')];

    expect(hasAvailableSeat(2, reservations)).toBe(true);
    expect(canConfirmReservation(2, reservations)).toBe(true);
  });

  it('nunca devuelve disponibilidad negativa', () => {
    const reservations = [
      reservation('1', 'confirmed'),
      reservation('2', 'confirmed'),
      reservation('3', 'confirmed'),
    ];

    expect(getAvailableSeats(2, reservations)).toBe(0);
  });

  it('rechaza capacidades inválidas', () => {
    expect(() => getAvailableSeats(0, [])).toThrow(
      'Weekly table capacity must be a positive integer',
    );
    expect(() => getAvailableSeats(2.5, [])).toThrow(
      'Weekly table capacity must be a positive integer',
    );
  });
});
