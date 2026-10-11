import { Link } from 'react-router-dom';

import { useAccount } from '../features/auth/hooks/useAccount';
import { useAuth } from '../features/auth/hooks/useAuth';
import { usePublicWeeklyTables } from '../features/weekly-tables/hooks/usePublicWeeklyTables';
import { useTableReservationRequest } from '../features/weekly-tables/hooks/useTableReservationRequest';
import {
  getAvailableSeats,
  isWeeklyTableFull,
} from '../features/weekly-tables/utils/reservationAvailability';
import { formatWeeklyTableSchedule } from '../features/weekly-tables/utils/weeklyTableSchedule';

export function WeeklyTablesPage() {
  const { user } = useAuth();
  const { account } = useAccount();
  const isMember = account?.role === 'member' && Boolean(account.memberId);
  const { weeklyTables, loading, error } = usePublicWeeklyTables();
  const {
    submittingTableId,
    feedbackTableId,
    result,
    error: reservationError,
    loadingReservations,
    reservationsLoadFailed,
    retryReservations,
    requestReservation,
    getReservationStatus,
  } = useTableReservationRequest(
    user?.uid ?? null,
    account?.role === 'member' ? account.memberId ?? null : null,
  );

  return (
    <main className="page-shell weekly-page">
      <header className="weekly-hero">
        <div className="weekly-hero__content">
          <p className="weekly-hero__eyebrow">SIERPES DEL SUR / EXPERIENCIAS</p>
          <h1>Mesas semanales<span className="weekly-hero__period">.</span></h1>
          <p className="weekly-hero__description">
            Cada mesa es una historia por descubrir. Encontrá tu próxima
            aventura, conocé a quienes la dirigen y sumate a jugar.
          </p>
          <div className="weekly-hero__footer">
            <span>HISTORIAS COMPARTIDAS</span>
            <span>ROSARIO, ARGENTINA</span>
          </div>
        </div>
      </header>

      {loading && <p className="intro">Cargando mesas...</p>}

      {!loading && error && <p className="form-error">{error}</p>}

      {!loading && !error && weeklyTables.length === 0 && (
        <p className="intro">No hay mesas abiertas por el momento.</p>
      )}

      {!loading && !error && weeklyTables.length > 0 && (
        <section className="weekly-section" aria-label="Mesas semanales abiertas">
          <div className="weekly-section__heading">
            <div>
              <p className="weekly-section__eyebrow">TU PRÓXIMA HISTORIA</p>
              <h2>Explorá las mesas</h2>
            </div>
            <span className="weekly-section__count">
              {weeklyTables.length} {weeklyTables.length === 1 ? 'mesa abierta' : 'mesas abiertas'}
            </span>
          </div>
          <div className="weekly-grid">
          {weeklyTables.map((weeklyTable) => {
            const availableSeats = getAvailableSeats(
              weeklyTable.capacity,
              weeklyTable.confirmedCount,
            );
            const full = isWeeklyTableFull(weeklyTable.capacity, weeklyTable.confirmedCount);
            const reservationStatus = getReservationStatus(weeklyTable.id);
            const systemName = weeklyTable.system.toLowerCase();
            const atmosphere = systemName.includes('cthulhu')
              ? 'cosmic'
              : systemName.includes('dungeons') || systemName.includes('dragons')
                ? 'fantasy'
                : systemName.includes('vampiro') || systemName.includes('vampire')
                  ? 'gothic'
                  : 'classic';

            return (
              <article className={`weekly-card weekly-card--${atmosphere}`} key={weeklyTable.id}>
                <div className="weekly-card__top">
                  <div className="weekly-card__identity">
                    <span className="weekly-card__index">SIERPES / MESA SEMANAL</span>
                    <span className="weekly-card__art" aria-hidden="true">
                      {atmosphere === 'cosmic'
                        ? '✦'
                        : atmosphere === 'fantasy'
                          ? '◇'
                          : atmosphere === 'gothic'
                            ? '✧'
                            : '◈'}
                    </span>
                  </div>
                  <span className={full ? 'weekly-card__availability is-full' : 'weekly-card__availability'}>
                    {full
                      ? 'Mesa completa'
                      : `${availableSeats} ${availableSeats === 1 ? 'lugar disponible' : 'lugares disponibles'}`}
                  </span>
                </div>
                <div className="weekly-card__body">
                <p className="weekly-card__system">{weeklyTable.system}</p>
                <h3 className="weekly-card__title">{weeklyTable.title}</h3>

                <dl className="weekly-card__details">
                  <div>
                    <dt>Director/a</dt>
                    <dd>{weeklyTable.gameMasterName}</dd>
                  </div>

                  <div>
                    <dt>Horario</dt>
                    <dd>{formatWeeklyTableSchedule(weeklyTable.weekday, weeklyTable.startsAt)}</dd>
                  </div>

                  {weeklyTable.locationName && (
                    <div>
                      <dt>Lugar</dt>
                      <dd>{weeklyTable.locationName}</dd>
                    </div>
                  )}

                  <div>
                    <dt>Modalidad</dt>
                    <dd>Reserva con confirmación</dd>
                  </div>

                  <div>
                    <dt>Principiantes</dt>
                    <dd>
                      {weeklyTable.beginnerFriendly ? 'Bienvenidos' : 'Experiencia recomendada'}
                    </dd>
                  </div>
                </dl>

                {!user && <Link className="weekly-card__button" to="/ingresar">Ingresar para reservar</Link>}

                {user &&
                  isMember &&
                  !loadingReservations &&
                  !reservationsLoadFailed &&
                  (reservationStatus === null || reservationStatus === 'cancelled') && (
                  <button
                    className="weekly-card__button"
                    type="button"
                    disabled={submittingTableId !== null}
                    onClick={() => void requestReservation(weeklyTable.id)}
                  >
                    {submittingTableId === weeklyTable.id
                      ? 'Enviando...'
                      : full
                        ? 'Entrar en lista de espera'
                        : 'Solicitar lugar'}
                  </button>
                )}

                {user && isMember && loadingReservations && !reservationsLoadFailed && (
                  <p>Consultando tu reserva...</p>
                )}
                {user && isMember && reservationsLoadFailed && (
                  <div>
                    <p className="form-error">No pudimos consultar tus reservas.</p>
                    <button type="button" onClick={retryReservations}>
                      Reintentar
                    </button>
                  </div>
                )}

                {reservationStatus === 'pending' && (
                  <p className="weekly-card__status weekly-card__status--pending">
                    Solicitud pendiente de confirmación.
                  </p>
                )}

                {reservationStatus === 'confirmed' && (
                  <p className="weekly-card__status weekly-card__status--confirmed">
                    Lugar confirmado.
                  </p>
                )}

                {reservationStatus === 'waitlisted' && (
                  <p className="weekly-card__status weekly-card__status--waitlisted">
                    Estás en lista de espera.
                  </p>
                )}

                {reservationStatus === 'cancelled' && (
                  <p className="weekly-card__status weekly-card__status--cancelled">
                    Solicitud cancelada.
                  </p>
                )}

                {full && reservationStatus === null && (
                  <p className="weekly-card__note">
                    Podés solicitar un lugar. La administración revisará tu pedido.
                  </p>
                )}

                {feedbackTableId === weeklyTable.id && reservationError && (
                  <p className="form-error">{reservationError}</p>
                )}

                {feedbackTableId === weeklyTable.id &&
                  result?.status === 'pending' &&
                  !result.created && <p>Ya tenés una solicitud pendiente para esta mesa.</p>}

                {feedbackTableId === weeklyTable.id && result?.status === 'pending' && result.created && (
                  <p>Solicitud enviada. La administración revisará tu pedido.</p>
                )}

                {feedbackTableId === weeklyTable.id && result?.status === 'confirmed' && (
                  <p>Tu lugar en esta mesa ya está confirmado.</p>
                )}

                {feedbackTableId === weeklyTable.id && result?.status === 'waitlisted' && (
                  <p>Ya estás en la lista de espera de esta mesa.</p>
                )}
                </div>
              </article>
            );
          })}
          </div>
        </section>
      )}
    </main>
  );
}
