import type { ClubRole } from '../types/member';
import type { MemberLegajoWeeklyTableReservationStatus } from '../services/memberLegajoService';

export const clubRoleLabels: Record<ClubRole, string> = {
  member: 'Miembro',
  player: 'Jugador',
  'game-master': 'Director de juego',
  assistant: 'Asistente',
  staff: 'Staff',
  stand: 'Stand',
  'guest-club': 'Club invitado',
};
export const reservationStatusLabels: Record<MemberLegajoWeeklyTableReservationStatus, string> = {
  pending: 'Pendiente de confirmación',
  waitlisted: 'En lista de espera',
  confirmed: 'Lugar confirmado',
};
export const weekdayLabels: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};
export function formatMemberDate(value: string, compact = false): string {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(
        'es-AR',
        compact ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { dateStyle: 'long' },
      ).format(date);
}
