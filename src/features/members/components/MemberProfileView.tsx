import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { MemberLegajo } from '../services/memberLegajoService';
import type { MemberSocialProfile } from '../services/memberProfileService';
import {
  clubRoleLabels,
  formatMemberDate,
  reservationStatusLabels,
  weekdayLabels,
} from '../presentation/legajoPresentation';

interface MemberProfileViewProps {
  legajo: MemberLegajo | null;
  legajoLoading: boolean;
  legajoError: string | null;
  profile: MemberSocialProfile;
  avatar: ReactNode;
  editor: ReactNode;
}

export function MemberProfileView({ legajo, legajoLoading, legajoError, profile, avatar, editor }: MemberProfileViewProps) {
  const name = profile.publicName || legajo?.displayName || 'Tu perfil';
  return (
    <main className="page-shell member-home">
      <header className="member-home__masthead">
        <span>LA GUARIDA / TU ESPACIO</span>
        {legajo && (
          <span className={`member-state member-state--${legajo.status}`}>
            {legajo.status === 'active' ? 'Socio activo' : 'Socio inactivo'}
          </span>
        )}
      </header>
      <section className="member-home__identity" aria-labelledby="member-name">
        <div className="member-portrait">
          {avatar}
          <span className="member-portrait__label">SIERPES DEL SUR</span>
        </div>
        <div>
          <p className="eyebrow">Tu nombre en la mesa</p>
          <div className="member-home__name">
            <h1 id="member-name">{name}</h1>
            {editor}
          </div>
          {legajo && name !== legajo.displayName && <p className="member-real-name">{legajo.displayName}</p>}
          <p className="intro">
            {profile.bio ||
              'Este espacio es tuyo. Sumá tu biografía y los sistemas que más te gusta jugar.'}
          </p>
          <ul className="member-systems" aria-label="Sistemas favoritos">
            {profile.favoriteSystems.map((system) => (
              <li key={system}>{system}</li>
            ))}
          </ul>
        </div>
      </section>
      {!legajo && (
        <section className="member-panel" role={legajoLoading ? 'status' : 'alert'}>
          <p>
            {legajoLoading
              ? 'Cargando tu actividad...'
              : legajoError ?? 'No pudimos cargar tu legajo.'}
          </p>
        </section>
      )}
      {legajo && (
        <>
      <dl className="member-home__summary">
        <div>
          <dt>Socio desde</dt>
          <dd>{formatMemberDate(legajo.joinedAt)}</dd>
        </div>
        <div>
          <dt>Eventos registrados</dt>
          <dd>{legajo.eventParticipations.length}</dd>
        </div>
        <div>
          <dt>Mesas jugadas</dt>
          <dd>{legajo.weeklyTableAttendances.length}</dd>
        </div>
        <div>
          <dt>Reservas activas</dt>
          <dd>{legajo.weeklyTableReservations.length}</dd>
        </div>
      </dl>
      <div className="member-dashboard">
        <section className="member-panel member-panel--reservations" aria-labelledby="member-next">
          <header>
            <p className="eyebrow">TU PRÓXIMA PARTIDA</p>
            <h2 id="member-next">Volvé a la mesa.</h2>
          </header>
          {legajo.weeklyTableReservations.length === 0 ? (
            <div className="member-empty">
              <p>No tenés reservas activas.</p>
              <p>Buscá una propuesta, revisá quién dirige y solicitá tu lugar.</p>
              <Link className="member-action" to="/mesas">
                Explorar mesas
              </Link>
            </div>
          ) : (
            <ul className="member-reservations">
              {legajo.weeklyTableReservations.map((reservation) => (
                <li key={reservation.reservationId}>
                  <span className={`reservation-state reservation-state--${reservation.status}`}>
                    {reservationStatusLabels[reservation.status]}
                  </span>
                  <h3>{reservation.subjectSnapshot.title}</h3>
                  <p>{reservation.subjectSnapshot.system}</p>
                  <dl>
                    <div>
                      <dt>Cuándo</dt>
                      <dd>
                        {weekdayLabels[reservation.subjectSnapshot.weekday]} ·{' '}
                        {reservation.subjectSnapshot.startsAt}
                      </dd>
                    </div>
                    <div>
                      <dt>Director/a</dt>
                      <dd>{reservation.subjectSnapshot.gameMasterName}</dd>
                    </div>
                    {reservation.subjectSnapshot.locationName && (
                      <div>
                        <dt>Lugar</dt>
                        <dd>{reservation.subjectSnapshot.locationName}</dd>
                      </div>
                    )}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="member-panel member-journal">
          <p className="eyebrow">ARCHIVO PERSONAL</p>
          <h2>Tu legajo.</h2>
          <p>Las partidas, encuentros y participaciones que el club registró a tu nombre.</p>
          <Link className="member-action" to="/mi-legajo">
            Abrir mi legajo
          </Link>
          <p className="member-journal__privacy">
            Tu perfil social y tu legajo son distintos. Elegís qué datos del perfil compartís con
            otros socios.
          </p>
        </aside>
        <section className="member-panel member-history" aria-labelledby="member-history">
          <header>
            <p className="eyebrow">HUELLAS EN EL CLUB</p>
            <h2 id="member-history">Lo que ya jugaste.</h2>
          </header>
          <div className="member-history__columns">
            <div>
              <h3>Encuentros</h3>
              {legajo.eventParticipations.length === 0 ? (
                <p>No hay participaciones registradas todavía.</p>
              ) : (
                legajo.eventParticipations.slice(0, 4).map((event) => (
                  <article key={event.participationId}>
                    <strong>{event.subjectSnapshot.title}</strong>
                    <p>{event.roles.map((role) => clubRoleLabels[role]).join(' · ')}</p>
                  </article>
                ))
              )}
            </div>
            <div>
              <h3>Mesas</h3>
              {legajo.weeklyTableAttendances.length === 0 ? (
                <p>No hay asistencias registradas todavía.</p>
              ) : (
                legajo.weeklyTableAttendances.slice(0, 4).map((attendance) => (
                  <article key={attendance.sessionId}>
                    <strong>{attendance.subjectSnapshot.title}</strong>
                    <p>
                      {attendance.subjectSnapshot.system} ·{' '}
                      {formatMemberDate(attendance.subjectSnapshot.localDate)}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
          <Link to="/mi-legajo">Consultar el registro completo</Link>
        </section>
      </div>
        </>
      )}
    </main>
  );
}
