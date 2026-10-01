import { Link } from 'react-router-dom';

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
  const { weeklyTables, loading, error } = usePublicWeeklyTables();
  const {
    submittingTableId,
    feedbackTableId,
    result,
    error: reservationError,
    requestReservation,
  } = useTableReservationRequest();

  return (
    <main className="page-shell">
      <p className="eyebrow">Sierpes del Sur</p>
      <h1>Mesas semanales</h1>

      {loading && <p className="intro">Cargando mesas...</p>}

      {!loading && error && <p className="form-error">{error}</p>}

      {!loading && !error && weeklyTables.length === 0 && (
        <p className="intro">No hay mesas abiertas por el momento.</p>
      )}

      {!loading && !error && weeklyTables.length > 0 && (
        <section aria-label="Mesas semanales abiertas">
          {weeklyTables.map((weeklyTable) => {
            const availableSeats = getAvailableSeats(
              weeklyTable.capacity,
              weeklyTable.confirmedCount,
            );
            const full = isWeeklyTableFull(weeklyTable.capacity, weeklyTable.confirmedCount);

            return (
              <article key={weeklyTable.id}>
                <p className="eyebrow">{weeklyTable.system}</p>
                <h2>{weeklyTable.title}</h2>

                <dl>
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
                    <dt>Disponibilidad</dt>
                    <dd>
                      {full
                        ? 'Mesa completa'
                        : `${availableSeats} ${
                            availableSeats === 1 ? 'lugar disponible' : 'lugares disponibles'
                          }`}
                    </dd>
                  </div>

                  <div>
                    <dt>Principiantes</dt>
                    <dd>
                      {weeklyTable.beginnerFriendly ? 'Bienvenidos' : 'Experiencia recomendada'}
                    </dd>
                  </div>
                </dl>

                {!user && !full && <Link to="/ingresar">Ingresar para reservar</Link>}

                {user && !full && (
                  <button
                    type="button"
                    disabled={submittingTableId !== null}
                    onClick={() => void requestReservation(weeklyTable.id)}
                  >
                    {submittingTableId === weeklyTable.id ? 'Enviando...' : 'Solicitar lugar'}
                  </button>
                )}

                {full && <p>Mesa completa</p>}

                {feedbackTableId === weeklyTable.id && reservationError && (
                  <p className="form-error">{reservationError}</p>
                )}

                {feedbackTableId === weeklyTable.id && result?.status === 'pending' && (
                  <p>
                    {result.created
                      ? 'Solicitud enviada. Queda pendiente de confirmación.'
                      : 'Ya tenés una solicitud pendiente para esta mesa.'}
                  </p>
                )}

                {feedbackTableId === weeklyTable.id && result?.status === 'confirmed' && (
                  <p>Tu lugar en esta mesa ya está confirmado.</p>
                )}

                {feedbackTableId === weeklyTable.id && result?.status === 'waitlisted' && (
                  <p>Ya estás en la lista de espera de esta mesa.</p>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
