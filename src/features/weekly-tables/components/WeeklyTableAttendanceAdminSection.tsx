import { useMemo, useState, type FormEvent } from 'react';

import type { Member } from '../../members/types/member';
import type { UseWeeklyTableAttendanceAdminResult } from '../hooks/useWeeklyTableAttendanceAdmin';
import type { WeeklyTable } from '../types/weeklyTable';

interface WeeklyTableAttendanceAdminSectionProps {
  admin: UseWeeklyTableAttendanceAdminResult;
  members: Member[];
  weeklyTables: WeeklyTable[];
}

export function WeeklyTableAttendanceAdminSection({
  admin,
  members,
  weeklyTables,
}: WeeklyTableAttendanceAdminSectionProps) {
  const {
    sessions,
    selectedSessionId,
    attendances,
    loadingSessions,
    loadingAttendances,
    activeAction,
    error,
    selectSession,
    materializeSession,
    recordAttendance,
    removeAttendance,
  } = admin;

  const [weeklyTableId, setWeeklyTableId] = useState('');
  const [localDate, setLocalDate] = useState('');

  const selectedSession = useMemo(
    () =>
      sessions.find((session) => session.id === selectedSessionId) ?? null,
    [selectedSessionId, sessions],
  );

  const attendanceByMemberId = useMemo(
    () =>
      new Map(
        attendances.map((attendance) => [
          attendance.memberId,
          attendance,
        ]),
      ),
    [attendances],
  );

  const busy = activeAction !== null;

  function getNextOccurrenceDate(weekday: WeeklyTable['weekday']): string {
    const today = new Date();
    const currentIsoWeekday = today.getDay() === 0 ? 7 : today.getDay();
    const daysUntilOccurrence = (weekday - currentIsoWeekday + 7) % 7;
    const occurrence = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + daysUntilOccurrence,
    );

    const year = occurrence.getFullYear();
    const month = String(occurrence.getMonth() + 1).padStart(2, '0');
    const day = String(occurrence.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  function handleWeeklyTableChange(nextWeeklyTableId: string) {
    setWeeklyTableId(nextWeeklyTableId);

    const table = weeklyTables.find(
      (candidate) => candidate.id === nextWeeklyTableId,
    );

    if (!table) {
      setLocalDate('');
      return;
    }

    setLocalDate(getNextOccurrenceDate(table.weekday));
  }

  async function handleMaterialize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const session = await materializeSession(weeklyTableId, localDate);

    if (!session) {
      return;
    }

    setWeeklyTableId(session.weeklyTableId);
    setLocalDate(session.localDate);
  }

  return (
    <section aria-labelledby="weekly-table-attendance-admin-heading">
      <h2 id="weekly-table-attendance-admin-heading">
        Asistencia a mesas semanales
      </h2>

      <p>
        Gestioná la asistencia real de los miembros a una sesión concreta.
        Una reserva confirmada no registra asistencia.
      </p>

      <h3>Preparar sesión</h3>

      <form onSubmit={(event) => void handleMaterialize(event)}>
        <label>
          Mesa semanal
          <select
            required
            value={weeklyTableId}
            disabled={busy}
            onChange={(event) =>
              handleWeeklyTableChange(event.target.value)
            }
          >
            <option value="">Seleccionar mesa</option>
            {weeklyTables.map((table) => (
              <option key={table.id} value={table.id}>
                {table.title} — {table.gameMasterName}
              </option>
            ))}
          </select>
        </label>

        <label>
          Fecha
          <input
            required
            type="date"
            value={localDate}
            disabled={busy}
            onChange={(event) => setLocalDate(event.target.value)}
          />
        </label>

        <button
          disabled={busy || !weeklyTableId || !localDate}
          type="submit"
        >
          {activeAction?.type === 'materialize'
            ? 'Preparando...'
            : 'Preparar sesión'}
        </button>
      </form>

      <h3>Sesiones registradas</h3>

      {loadingSessions && <p>Cargando sesiones...</p>}

      {!loadingSessions && sessions.length === 0 && (
        <p>No hay sesiones registradas.</p>
      )}

      {!loadingSessions && sessions.length > 0 && (
        <label>
          Sesión
          <select
            value={selectedSessionId ?? ''}
            disabled={busy}
            onChange={(event) => {
              void selectSession(event.target.value || null);
            }}
          >
            <option value="">Seleccionar sesión</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.localDate} — {session.title} — {session.startsAt}
                {session.status === 'cancelled' ? ' — Cancelada' : ''}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="form-error">{error}</p>}

      {selectedSession && (
        <>
          <h3>Asistencia de la sesión</h3>

          <p>
            {selectedSession.localDate} — {selectedSession.title} —{' '}
            {selectedSession.system} — {selectedSession.startsAt}
          </p>

          <p>
            Director/a: {selectedSession.gameMasterName}
            {selectedSession.locationName
              ? ` — ${selectedSession.locationName}`
              : ''}
          </p>

          {selectedSession.status === 'cancelled' && (
            <p>
              La sesión está cancelada. No se pueden registrar nuevas
              asistencias, pero sí corregir asistencias existentes.
            </p>
          )}

          {loadingAttendances && <p>Cargando asistencias...</p>}

          {!loadingAttendances && members.length === 0 && (
            <p>No hay miembros registrados.</p>
          )}

          {!loadingAttendances && members.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th scope="col">Miembro</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Asistencia</th>
                  <th scope="col">Origen</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>

              <tbody>
                {members.map((member) => {
                  const attendance = attendanceByMemberId.get(member.id);
                  const isCurrentAction =
                    activeAction?.sessionId === selectedSession.id &&
                    activeAction.memberId === member.id;

                  return (
                    <tr key={member.id}>
                      <td>{member.displayName}</td>
                      <td>
                        {member.status === 'active' ? 'Activo' : 'Inactivo'}
                      </td>
                      <td>{attendance ? 'Presente' : 'Sin registrar'}</td>
                      <td>
                        {attendance
                          ? attendance.source === 'manual'
                            ? 'Manual'
                            : 'RFID'
                          : '—'}
                      </td>
                      <td>
                        {attendance ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              void removeAttendance(member.id);
                            }}
                          >
                            {isCurrentAction &&
                            activeAction?.type === 'remove'
                              ? 'Corrigiendo...'
                              : 'Quitar asistencia'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={
                              busy ||
                              selectedSession.status === 'cancelled'
                            }
                            onClick={() => {
                              void recordAttendance(member.id);
                            }}
                          >
                            {isCurrentAction &&
                            activeAction?.type === 'record'
                              ? 'Registrando...'
                              : 'Registrar asistencia'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}
