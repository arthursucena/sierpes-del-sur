import { useEffect, useState } from 'react';

import {
  getMemberLegajo,
  type MemberLegajo,
  type MemberLegajoWeeklyTableReservationStatus,
} from '../services/memberLegajoService';
import type { ClubRole } from '../types/member';

interface MemberLegajoPanelProps {
  memberId: string;
  onClose: () => void;
}

const roleLabels: Record<ClubRole, string> = {
  member: 'Miembro',
  player: 'Jugador',
  'game-master': 'Game Master',
  assistant: 'Asistente',
  staff: 'Staff',
  stand: 'Stand',
  'guest-club': 'Club invitado',
};

const reservationStatusLabels: Record<
  MemberLegajoWeeklyTableReservationStatus,
  string
> = {
  pending: 'Pendiente',
  waitlisted: 'En lista de espera',
  confirmed: 'Confirmada',
};

const attendanceSourceLabels = {
  manual: 'Manual',
  rfid: 'RFID',
} as const;

const weekdayLabels: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

function formatEventStart(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function MemberLegajoPanel({
  memberId,
  onClose,
}: MemberLegajoPanelProps) {
  const [legajo, setLegajo] = useState<MemberLegajo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLegajo() {
      setLoading(true);
      setError(null);
      setLegajo(null);

      try {
        const result = await getMemberLegajo(memberId);

        if (active) {
          setLegajo(result);
        }
      } catch (loadError) {
        console.error('Error loading member legajo:', loadError);

        if (active) {
          setError('No pudimos cargar el legajo del socio.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadLegajo();

    return () => {
      active = false;
    };
  }, [memberId]);

  return (
    <section aria-labelledby="member-legajo-heading">
      <div>
        <div>
          <p className="eyebrow">Legajo del socio</p>
          <h2 id="member-legajo-heading">
            {legajo?.displayName ?? 'Cargando legajo...'}
          </h2>
        </div>

        <button type="button" onClick={onClose}>
          Cerrar
        </button>
      </div>

      {loading && <p>Cargando legajo...</p>}

      {!loading && error && <p className="form-error">{error}</p>}

      {!loading && !error && legajo && (
        <>
          <section aria-labelledby="member-legajo-identity-heading">
            <h3 id="member-legajo-identity-heading">
              Datos del socio
            </h3>

            <dl>
              <div>
                <dt>Correo</dt>
                <dd>{legajo.email}</dd>
              </div>

              <div>
                <dt>Estado</dt>
                <dd>
                  {legajo.status === 'active' ? 'Activo' : 'Inactivo'}
                </dd>
              </div>

              <div>
                <dt>Alta del legajo</dt>
                <dd>{legajo.joinedAt}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="member-legajo-events-heading">
            <h3 id="member-legajo-events-heading">
              Participaciones en eventos
            </h3>

            {legajo.eventParticipations.length === 0 ? (
              <p>
                Este socio todavía no tiene participaciones registradas.
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Evento</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Roles</th>
                    <th scope="col">Lugar</th>
                  </tr>
                </thead>

                <tbody>
                  {legajo.eventParticipations.map((participation) => {
                    const event = participation.subjectSnapshot;

                    return (
                      <tr key={participation.participationId}>
                        <td>
                          <strong>{event.title}</strong>
                        </td>
                        <td>{formatEventStart(event.startsAt)}</td>
                        <td>
                          {participation.roles
                            .map((role) => roleLabels[role])
                            .join(', ')}
                        </td>
                        <td>{event.locationName ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="member-legajo-attendances-heading">
            <h3 id="member-legajo-attendances-heading">
              Asistencias a mesas semanales
            </h3>

            {legajo.weeklyTableAttendances.length === 0 ? (
              <p>
                Este socio todavía no tiene asistencias registradas.
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Mesa</th>
                    <th scope="col">Horario</th>
                    <th scope="col">Game Master</th>
                    <th scope="col">Registro</th>
                    <th scope="col">Lugar</th>
                  </tr>
                </thead>

                <tbody>
                  {legajo.weeklyTableAttendances.map((attendance) => {
                    const session = attendance.subjectSnapshot;

                    return (
                      <tr key={attendance.sessionId}>
                        <td>{session.localDate}</td>
                        <td>
                          <strong>{session.title}</strong>
                          <div>{session.system}</div>
                        </td>
                        <td>{session.startsAt}</td>
                        <td>{session.gameMasterName}</td>
                        <td>{attendanceSourceLabels[attendance.source]}</td>
                        <td>{session.locationName ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="member-legajo-reservations-heading">
            <h3 id="member-legajo-reservations-heading">
              Reservas de mesas semanales
            </h3>

            {legajo.weeklyTableReservations.length === 0 ? (
              <p>
                Este socio no tiene reservas activas de mesas semanales.
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Mesa</th>
                    <th scope="col">Horario</th>
                    <th scope="col">Game Master</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Lugar</th>
                  </tr>
                </thead>

                <tbody>
                  {legajo.weeklyTableReservations.map((reservation) => {
                    const table = reservation.subjectSnapshot;

                    return (
                      <tr key={reservation.reservationId}>
                        <td>
                          <strong>{table.title}</strong>
                          <div>{table.system}</div>
                        </td>
                        <td>
                          {weekdayLabels[table.weekday]} {table.startsAt}
                        </td>
                        <td>{table.gameMasterName}</td>
                        <td>
                          {reservationStatusLabels[reservation.status]}
                        </td>
                        <td>{table.locationName ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </section>
  );
}
