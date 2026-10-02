import { useEffect, useMemo, useState } from 'react';

import { getMembers } from '../../members/services/memberService';
import type { Member } from '../../members/types/member';
import { useTableReservationAdmin } from '../hooks/useTableReservationAdmin';
import type { WeeklyTable } from '../types/weeklyTable';

const statusLabels = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  waitlisted: 'Lista de espera',
  cancelled: 'Cancelada',
} as const;

interface TableReservationAdminSectionProps {
  weeklyTables: WeeklyTable[];
  adjustConfirmedCount: (weeklyTableId: string, delta: 1 | -1) => void;
}

export function TableReservationAdminSection({
  weeklyTables,
  adjustConfirmedCount,
}: TableReservationAdminSectionProps) {
  const {
    reservations,
    loading: reservationsLoading,
    activeAction,
    error: reservationError,
    confirmReservation,
    waitlistReservation,
    cancelReservation,
  } = useTableReservationAdmin();

  const [members, setMembers] = useState<Member[]>([]);
  const [relatedDataLoading, setRelatedDataLoading] = useState(true);
  const [relatedDataError, setRelatedDataError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getMembers()
      .then((memberRecords) => {
        if (active) {
          setMembers(memberRecords);
          setRelatedDataError(null);
        }
      })
      .catch((loadError: unknown) => {
        console.error('Error loading reservation related data:', loadError);

        if (active) {
          setRelatedDataError('No pudimos cargar los datos asociados a las reservas.');
        }
      })
      .finally(() => {
        if (active) {
          setRelatedDataLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const memberNamesById = useMemo(
    () => new Map(members.map((member) => [member.id, member.displayName])),
    [members],
  );

  const weeklyTablesById = useMemo(
    () => new Map(weeklyTables.map((table) => [table.id, table])),
    [weeklyTables],
  );

  const sortedReservations = useMemo(
    () =>
      [...reservations].sort((left, right) => {
        if (left.status === 'pending' && right.status !== 'pending') {
          return -1;
        }

        if (left.status !== 'pending' && right.status === 'pending') {
          return 1;
        }

        return right.createdAt.localeCompare(left.createdAt);
      }),
    [reservations],
  );

  const loading = reservationsLoading || relatedDataLoading;
  const error = reservationError ?? relatedDataError;

  async function handleConfirmReservation(
    reservationId: string,
    weeklyTableId: string,
  ): Promise<void> {
    const result = await confirmReservation(reservationId);

    if (result.succeeded && result.changed) {
      adjustConfirmedCount(weeklyTableId, 1);
    }
  }

  async function handleCancelReservation(
    reservationId: string,
    weeklyTableId: string,
    previousStatus: 'pending' | 'confirmed' | 'waitlisted' | 'cancelled',
  ): Promise<void> {
    const result = await cancelReservation(reservationId);

    if (result.succeeded && result.changed && previousStatus === 'confirmed') {
      adjustConfirmedCount(weeklyTableId, -1);
    }
  }

  return (
    <section aria-labelledby="table-reservations-admin-heading">
      <h2 id="table-reservations-admin-heading">Solicitudes de mesas</h2>
      <p>Revisá las solicitudes de los socios y confirmá los lugares disponibles.</p>

      {loading && <p>Cargando solicitudes...</p>}
      {!loading && error && <p className="form-error">{error}</p>}

      {!loading && !error && sortedReservations.length === 0 && (
        <p>No hay solicitudes de mesas registradas.</p>
      )}

      {!loading && !error && sortedReservations.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">Socio</th>
              <th scope="col">Mesa</th>
              <th scope="col">Sistema</th>
              <th scope="col">Estado</th>
              <th scope="col">Acción</th>
            </tr>
          </thead>

          <tbody>
            {sortedReservations.map((reservation) => {
              const weeklyTable = weeklyTablesById.get(reservation.weeklyTableId);

              const memberName = memberNamesById.get(reservation.memberId) ?? 'Socio no disponible';

              return (
                <tr key={reservation.id}>
                  <td>{memberName}</td>
                  <td>{weeklyTable?.title ?? 'Mesa no disponible'}</td>
                  <td>{weeklyTable?.system ?? '—'}</td>
                  <td>{statusLabels[reservation.status]}</td>
                  <td>
                    {reservation.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={activeAction !== null}
                          onClick={() =>
                            void handleConfirmReservation(reservation.id, reservation.weeklyTableId)
                          }
                        >
                          {activeAction?.reservationId === reservation.id &&
                          activeAction.type === 'confirm'
                            ? 'Confirmando...'
                            : 'Confirmar'}
                        </button>

                        <button
                          type="button"
                          disabled={activeAction !== null}
                          onClick={() => void waitlistReservation(reservation.id)}
                        >
                          {activeAction?.reservationId === reservation.id &&
                          activeAction.type === 'waitlist'
                            ? 'Pasando a lista...'
                            : 'Lista de espera'}
                        </button>

                        <button
                          type="button"
                          disabled={activeAction !== null}
                          onClick={() =>
                            void handleCancelReservation(
                              reservation.id,
                              reservation.weeklyTableId,
                              reservation.status,
                            )
                          }
                        >
                          {activeAction?.reservationId === reservation.id &&
                          activeAction.type === 'cancel'
                            ? 'Rechazando...'
                            : 'Rechazar'}
                        </button>
                      </>
                    )}

                    {reservation.status === 'waitlisted' && (
                      <>
                        <button
                          type="button"
                          disabled={activeAction !== null}
                          onClick={() =>
                            void handleConfirmReservation(reservation.id, reservation.weeklyTableId)
                          }
                        >
                          {activeAction?.reservationId === reservation.id &&
                          activeAction.type === 'confirm'
                            ? 'Confirmando...'
                            : 'Confirmar'}
                        </button>

                        <button
                          type="button"
                          disabled={activeAction !== null}
                          onClick={() =>
                            void handleCancelReservation(
                              reservation.id,
                              reservation.weeklyTableId,
                              reservation.status,
                            )
                          }
                        >
                          {activeAction?.reservationId === reservation.id &&
                          activeAction.type === 'cancel'
                            ? 'Cancelando...'
                            : 'Cancelar'}
                        </button>
                      </>
                    )}

                    {reservation.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={activeAction !== null}
                        onClick={() =>
                          void handleCancelReservation(
                            reservation.id,
                            reservation.weeklyTableId,
                            reservation.status,
                          )
                        }
                      >
                        {activeAction?.reservationId === reservation.id &&
                        activeAction.type === 'cancel'
                          ? 'Cancelando...'
                          : 'Cancelar'}
                      </button>
                    )}

                    {reservation.status === 'cancelled' && '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
