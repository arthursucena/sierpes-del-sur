import { NavLink } from 'react-router-dom';
import { formatEventDateTime } from '../../events/utils/eventDateTime';
import type { MemberLegajo } from '../services/memberLegajoService';
import {
  clubRoleLabels as roleLabels,
  reservationStatusLabels,
  weekdayLabels,
  formatMemberDate,
} from '../presentation/legajoPresentation';

export function MemberLegajoView({ legajo }: { legajo: MemberLegajo }) {
  return (
    <main className="page-shell member-legajo">
      <p className="eyebrow">LA GUARIDA / ARCHIVO PERSONAL</p>
      <h1>{legajo.displayName}</h1>
      <p className="intro">Tu historia en Sierpes del Sur.</p>

      <nav className="member-legajo__navigation" aria-label="Tu espacio en Sierpes">
        <NavLink to="/mi-perfil">Perfil</NavLink>
        <a href="#legajo-reservations-heading">Mis reservas</a>
      </nav>

      <section aria-labelledby="legajo-data-heading">
        <h2 id="legajo-data-heading">Datos del socio</h2>

        <dl>
          <dt>Correo</dt>
          <dd>{legajo.email}</dd>

          <dt>Estado</dt>
          <dd>{legajo.status === 'active' ? 'Activo' : 'Inactivo'}</dd>

          <dt>Alta del legajo</dt>
          <dd>{formatMemberDate(legajo.joinedAt)}</dd>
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
                    <td>{formatEventDateTime(event.startsAt, event.timeZone)}</td>
                    <td>{participation.roles.map((role) => roleLabels[role]).join(', ')}</td>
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
                    <td>{formatMemberDate(session.localDate)}</td>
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
