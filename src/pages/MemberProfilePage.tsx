import { useState } from 'react';
import { NavLink } from 'react-router-dom';

import { useAccount } from '../features/auth/hooks/useAccount';
import { signOutCurrentUser } from '../features/auth/services/authService';
import { MemberAvatarEditor } from '../features/members/components/MemberAvatarEditor';
import { MemberProfileEditor } from '../features/members/components/MemberProfileEditor';
import { MemberSpaceNavigation } from '../features/members/components/MemberSpaceNavigation';
import { useMyMemberLegajo } from '../features/members/hooks/useMyMemberLegajo';
import { useMyMemberProfile } from '../features/members/hooks/useMyMemberProfile';

const roleLabels = {
  member: 'Miembro',
  player: 'Jugador',
  'game-master': 'Game Master',
  assistant: 'Asistente',
  staff: 'Staff',
  stand: 'Stand',
  'guest-club': 'Club invitado',
} as const;

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function getInitial(value: string): string {
  const initial = value.trim().charAt(0).toUpperCase();

  return initial || 'S';
}

export function MemberProfilePage() {
  const [saved, setSaved] = useState<null | { memberId: string; profile: import('../features/members/services/memberProfileService').MemberSocialProfile }>(null);
  const {
    account,
    linkStatus,
    loading: accountLoading,
    error: accountError,
  } = useAccount();

  const {
    memberProfile,
    loading: profileLoading,
    error: profileError,
  } = useMyMemberProfile();

  const {
    legajo,
    loading: legajoLoading,
    error: legajoError,
  } = useMyMemberLegajo();

  if (accountLoading || profileLoading || legajoLoading) {
    return <main className="page-shell">Cargando tu espacio...</main>;
  }

  if (linkStatus === 'no-member') {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Tu cuenta está verificada</h1>
        <p className="intro">
          Todavía no encontramos un socio de Sierpes del Sur asociado
          a tu correo.
        </p>
        <button type="button" onClick={() => void signOutCurrentUser()}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  if (linkStatus === 'duplicate-member') {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Necesitamos revisar tu cuenta</h1>
        <p className="intro">
          Encontramos más de un legajo asociado a tu correo.
        </p>
        <button type="button" onClick={() => void signOutCurrentUser()}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  if (
    accountError ||
    !account?.memberId ||
    profileError ||
    !memberProfile ||
    legajoError ||
    !legajo
  ) {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Mi perfil</h1>
        <p className="form-error" role="alert">
          {accountError ??
            profileError ??
            legajoError ??
            'No pudimos cargar tu espacio.'}
        </p>
      </main>
    );
  }

  const profile = saved?.memberId === memberProfile.memberId ? saved.profile : memberProfile.profile;
  const socialName = profile.publicName || legajo.displayName;

  return (
    <main className="page-shell member-home">
      <section className="member-home__identity">
        <MemberAvatarEditor key={memberProfile.memberId} memberId={memberProfile.memberId} initial={getInitial(socialName)} />

        <div>
          <p className="eyebrow">Mi perfil</p>
          <div className="member-home__name"><h1>{socialName}</h1><MemberProfileEditor profile={profile} onSaved={(updated) => setSaved({ memberId: memberProfile.memberId, profile: updated })} /></div>

          {socialName !== legajo.displayName ? (
            <p>{legajo.displayName}</p>
          ) : null}

          {profile.bio ? (
            <p className="intro">{profile.bio}</p>
          ) : (
            <p className="intro">Socio de Sierpes del Sur.</p>
          )}

          {profile.favoriteSystems.length > 0 ? (
            <p>{profile.favoriteSystems.join(' · ')}</p>
          ) : null}
        </div>
      </section>

      <MemberSpaceNavigation />

      <section
        className="member-home__legajo"
        aria-labelledby="my-legajo-heading"
      >
        <p className="eyebrow">Mi historia en Sierpes</p>
        <h2 id="my-legajo-heading">Mi legajo</h2>

        <div className="member-home__summary">
          <div>
            <strong>Socio desde</strong>
            <p>{formatDate(legajo.joinedAt)}</p>
          </div>

          <div>
            <strong>Estado</strong>
            <p>{legajo.status === 'active' ? 'Activo' : 'Inactivo'}</p>
          </div>

          <div>
            <strong>Eventos</strong>
            <p>{legajo.eventParticipations.length}</p>
          </div>

          <div>
            <strong>Asistencias</strong>
            <p>{legajo.weeklyTableAttendances.length}</p>
          </div>
        </div>

        <section aria-labelledby="events-heading">
          <h3 id="events-heading">Eventos</h3>

          {legajo.eventParticipations.length === 0 ? (
            <p>Todavía no tenés participaciones registradas.</p>
          ) : (
            <div>
              {legajo.eventParticipations.map((participation) => (
                <article key={participation.participationId}>
                  <strong>{participation.subjectSnapshot.title}</strong>
                  <p>
                    {participation.roles
                      .map((role) => roleLabels[role])
                      .join(' · ')}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="attendances-heading">
          <h3 id="attendances-heading">Mesas jugadas</h3>

          {legajo.weeklyTableAttendances.length === 0 ? (
            <p>Todavía no tenés asistencias registradas.</p>
          ) : (
            <div>
              {legajo.weeklyTableAttendances.map((attendance) => (
                <article key={attendance.sessionId}>
                  <strong>{attendance.subjectSnapshot.title}</strong>
                  <p>
                    {attendance.subjectSnapshot.system}
                    {' · '}
                    {formatDate(attendance.subjectSnapshot.localDate)}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {legajo.weeklyTableReservations.length > 0 ? (
          <section aria-labelledby="reservations-heading">
            <h3 id="reservations-heading">Próximas mesas</h3>

            <div>
              {legajo.weeklyTableReservations.map((reservation) => (
                <article key={reservation.reservationId}>
                  <strong>{reservation.subjectSnapshot.title}</strong>
                  <p>{reservation.subjectSnapshot.system}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <NavLink to="/mi-legajo">Ver legajo completo</NavLink>
      </section>
    </main>
  );
}
