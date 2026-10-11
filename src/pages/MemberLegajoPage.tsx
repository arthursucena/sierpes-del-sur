import { NavLink } from 'react-router-dom';

import { useMyMemberLegajo } from '../features/members/hooks/useMyMemberLegajo';

const roleLabels = {
  member: 'Miembro',
  player: 'Jugador',
  'game-master': 'Game Master',
  assistant: 'Asistente',
  staff: 'Staff',
  stand: 'Stand',
  'guest-club': 'Club invitado',
} as const;

const reservationStatusLabels = {
  pending: 'Pendiente',
  waitlisted: 'En lista de espera',
  confirmed: 'Confirmada',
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

export function MemberLegajoPage() {
  const { legajo, loading, error } = useMyMemberLegajo();

  if (loading) {
    return <main className="page-shell">Cargando legajo...</main>;
  }

  if (error || !legajo) {
    return (
      <main className="page-shell">
        <p className="eyebrow">Mi espacio</p>
        <h1>Mi legajo</h1>

        <p className="form-error" role="alert">
          {error ?? 'No pudimos cargar tu legajo.'}
        </p>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <p className="eyebrow">Mi espacio</p>
      <h1>{legajo.displayName}</h1>
      <p className="intro">Tu historia en Sierpes del Sur.</p>

      <nav aria-label="Tu espacio en Sierpes">
        <NavLink to="/mi-perfil">Perfil</NavLink>
        <NavLink to="/mi-legajo">Legajo</NavLink>
      </nav>

      <section aria-labelledby="legajo-data-heading">
        <h2 id="legajo-data-heading">Datos del socio</h2>

        <dl>
          <dt>Correo</dt>
          <dd>{legajo.email}</dd>

          <dt>Estado</dt>
          <dd>{legajo.status === 'active' ? 'Activo' : 'Inactivo'}</dd>

          <dt>Alta del legajo</dt>
          <dd>{legajo.joinedAt}</dd>
        </dl>
      </section>

      <section aria-labelledby="legajo-events-heading">
        <h2 id="legajo-events-heading">Participaciones en eventos</h2>

        {legajo.eventParticipations.length === 0 ? (
          <p>Todavía no tenés participaciones registradas.</p>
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
                    <td>{event.title}</td>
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

      <section aria-labelledby="legajo-attendances-heading">
        <h2 id="legajo-attendances-heading">Asistencias a mesas semanales</h2>

        {legajo.weeklyTableAttendances.length === 0 ? (
          <p>Todavía no tenés asistencias registradas.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Mesa</th>
                <th scope="col">Horario</th>
                <th scope="col">Game Master</th>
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
                    <td>{session.locationName ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="legajo-reservations-heading">
        <h2 id="legajo-reservations-heading">Reservas activas</h2>

        {legajo.weeklyTableReservations.length === 0 ? (
          <p>No tenés reservas activas de mesas semanales.</p>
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
                    <td>{reservationStatusLabels[reservation.status]}</td>
                    <td>{table.locationName ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
