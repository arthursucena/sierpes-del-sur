import type { TableReservation } from '../types/tableReservation';

export function countConfirmedReservations(reservations: TableReservation[]): number {
  return reservations.filter((reservation) => reservation.status === 'confirmed').length;
}

export function getAvailableSeats(capacity: number, reservations: TableReservation[]): number {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new Error('Weekly table capacity must be a positive integer');
  }

  const confirmedCount = countConfirmedReservations(reservations);

  return Math.max(0, capacity - confirmedCount);
}

export function hasAvailableSeat(capacity: number, reservations: TableReservation[]): boolean {
  return getAvailableSeats(capacity, reservations) > 0;
}

export function canConfirmReservation(capacity: number, reservations: TableReservation[]): boolean {
  return hasAvailableSeat(capacity, reservations);
}
