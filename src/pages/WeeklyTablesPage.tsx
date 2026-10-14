import { filterWeeklyTables } from '../features/weekly-tables/utils/filterWeeklyTables';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAccount } from '../features/auth/hooks/useAccount';
import { useAuth } from '../features/auth/hooks/useAuth';
import { usePublicWeeklyTables } from '../features/weekly-tables/hooks/usePublicWeeklyTables';
import { useTableReservationRequest } from '../features/weekly-tables/hooks/useTableReservationRequest';
import { isWeeklyTableFull } from '../features/weekly-tables/utils/reservationAvailability';
import { WeeklyTableSheet } from '../features/weekly-tables/components/WeeklyTableSheet';

export function WeeklyTablesPage() {
  const [search, setSearch] = useState('');
  const [system, setSystem] = useState('');
  const [beginnersOnly, setBeginnersOnly] = useState(false);
  const [seatsOnly, setSeatsOnly] = useState(false);
  const { user } = useAuth();
  const { account } = useAccount();
  const isMember = account?.role === 'member' && Boolean(account.memberId);
  const { weeklyTables, loading, error, retry } = usePublicWeeklyTables();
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
    account?.role === 'member' ? (account.memberId ?? null) : null,
  );

  const systems = useMemo(
    () => [...new Set(weeklyTables.map((table) => table.system))].sort(),
    [weeklyTables],
  );
  const filteredTables = filterWeeklyTables(weeklyTables, {
    search,
    system,
    beginnersOnly,
    seatsOnly,
  });

  return (
    <main className="page-shell weekly-page">
      <header className="weekly-hero">
        <div className="weekly-hero__content">
          <p className="weekly-hero__eyebrow">SIERPES DEL SUR / EXPERIENCIAS</p>
          <h1>
            Mesas semanales<span className="weekly-hero__period">.</span>
          </h1>
          <p className="weekly-hero__description">
            Consultá el sistema, el horario y quién dirige cada partida. Elegí una mesa y solicitá
            tu lugar.
          </p>
          <div className="weekly-hero__footer">
            <span>HISTORIAS COMPARTIDAS</span>
            <span>ROSARIO, ARGENTINA</span>
          </div>
        </div>
      </header>

      {loading && <p className="intro">Cargando mesas...</p>}

      {!loading && error && (
        <div className="weekly-load-error">
          <p className="form-error" role="alert">
            {error}
          </p>
          <button type="button" onClick={retry}>
            Volver a intentar
          </button>
        </div>
      )}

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
          <form className="weekly-filters" onSubmit={(event) => event.preventDefault()}>
            <label>
              Buscar mesa
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Título, sistema o director/a"
              />
            </label>
            <label>
              Sistema
              <select value={system} onChange={(event) => setSystem(event.target.value)}>
                <option value="">Todos los sistemas</option>
                {systems.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label className="weekly-filter-check">
              <input
                type="checkbox"
                checked={beginnersOnly}
                onChange={(event) => setBeginnersOnly(event.target.checked)}
              />{' '}
              Para principiantes
            </label>
            <label className="weekly-filter-check">
              <input
                type="checkbox"
                checked={seatsOnly}
                onChange={(event) => setSeatsOnly(event.target.checked)}
              />{' '}
              Con lugares disponibles
            </label>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSystem('');
                setBeginnersOnly(false);
                setSeatsOnly(false);
              }}
            >
              Limpiar filtros
            </button>
          </form>
          <p className="weekly-filter-results" role="status">
            {filteredTables.length}{' '}
            {filteredTables.length === 1 ? 'mesa encontrada' : 'mesas encontradas'}
          </p>
          {filteredTables.length === 0 && (
            <p>No hay mesas que coincidan. Probá cambiar los filtros.</p>
          )}
          <div className="weekly-grid">
            {filteredTables.map((weeklyTable) => {
              const full = isWeeklyTableFull(weeklyTable.capacity, weeklyTable.confirmedCount);
              const reservationStatus = getReservationStatus(weeklyTable.id);

              return (
                <WeeklyTableSheet table={weeklyTable} key={weeklyTable.id}>
                  {!user && (
                    <Link className="weekly-card__button" to="/ingresar">
                      Ingresar para reservar
                    </Link>
                  )}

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
                      Solicitud pendiente. Revisá el estado aquí o en Mi perfil; la administración debe confirmar tu lugar.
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
                      Mesa completa. Los miembros pueden entrar en lista de espera; eso no confirma un lugar.
                    </p>
                  )}

                  {feedbackTableId === weeklyTable.id && reservationError && (
                    <p className="form-error">{reservationError}</p>
                  )}

                  {feedbackTableId === weeklyTable.id &&
                    result?.status === 'pending' &&
                    !result.created && <p>Ya tenés una solicitud pendiente para esta mesa.</p>}

                  {feedbackTableId === weeklyTable.id &&
                    result?.status === 'pending' &&
                    result.created && (
                      <p>Solicitud enviada. Podés seguir el estado aquí o en Mi perfil. Tu lugar queda reservado cuando figure como confirmado.</p>
                    )}

                  {feedbackTableId === weeklyTable.id && result?.status === 'confirmed' && (
                    <p>Tu lugar en esta mesa ya está confirmado.</p>
                  )}

                  {feedbackTableId === weeklyTable.id && result?.status === 'waitlisted' && (
                    <p>Ya estás en la lista de espera de esta mesa.</p>
                  )}
                </WeeklyTableSheet>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
