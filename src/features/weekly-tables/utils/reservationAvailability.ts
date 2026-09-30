import type { TableReservation } from '../types/tableReservation';

function validateAvailabilityState(capacity: number, confirmedCount: number): void {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new Error('Weekly table capacity must be a positive integer');
  }

  if (!Number.isInteger(confirmedCount) || confirmedCount < 0 || confirmedCount > capacity) {
    throw new Error('Weekly table confirmed count must be an integer within capacity');
  }
}

export function countConfirmedReservations(reservations: TableReservation[]): number {
  return reservations.filter((reservation) => reservation.status === 'confirmed').length;
}

export function getAvailableSeats(capacity: number, confirmedCount: number): number {
  validateAvailabilityState(capacity, confirmedCount);
  return capacity - confirmedCount;
}

export function hasAvailableSeats(capacity: number, confirmedCount: number): boolean {
  return getAvailableSeats(capacity, confirmedCount) > 0;
}

export function isWeeklyTableFull(capacity: number, confirmedCount: number): boolean {
  return getAvailableSeats(capacity, confirmedCount) === 0;
}
