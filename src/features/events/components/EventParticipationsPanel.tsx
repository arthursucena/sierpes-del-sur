import { useCallback, useMemo, useState } from 'react';

import {
  deleteMemberParticipation,
  listEventParticipations,
  type EventParticipationResult,
} from '../../members/services/memberParticipationService';
import type { ClubRole, Member } from '../../members/types/member';
import type { Event } from '../types/event';
import { EventParticipationForm } from './EventParticipationForm';

interface EventParticipationsPanelProps {
  event: Event;
  members: Member[];
  initialParticipations: EventParticipationResult[];
  onParticipationsChange: (
    records: EventParticipationResult[],
  ) => void;
}

const roleLabels: Record<ClubRole, string> = {
  player: 'Jugador/a',
  'game-master': 'Director/a de juego',
  assistant: 'Asistente',
  staff: 'Staff',
  stand: 'Stand',
  'guest-club': 'Club invitado',
  member: 'Miembro',
};

export function EventParticipationsPanel({
  event,
  members,
  initialParticipations,
  onParticipationsChange,
}: EventParticipationsPanelProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingParticipation, setEditingParticipation] =
    useState<EventParticipationResult | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingParticipationId, setDeletingParticipationId] =
    useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const membersById = useMemo(
    () => new Map(members.map((member) => [member.id, member])),
    [members],
  );

  const refreshParticipations = useCallback(async () => {
    setRefreshing(true);

    try {
      const records = await listEventParticipations(event.id);
      onParticipationsChange(records);
      setError(null);
    } catch (loadError) {
      console.error('Error refreshing event participations:', loadError);
      setError('No pudimos actualizar las participaciones.');
    } finally {
      setRefreshing(false);
    }
  }, [event.id, onParticipationsChange]);

  async function handleDelete(
    participation: EventParticipationResult,
  ) {
    const member = membersById.get(participation.memberId);
    const memberName =
      member?.displayName ?? participation.memberId;

    const confirmed = window.confirm(
      `¿Eliminar la participación de ${memberName} en este evento?`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingParticipationId(participation.participationId);
    setError(null);

    try {
      await deleteMemberParticipation(
        event.id,
        participation.memberId,
      );

      const nextParticipations = initialParticipations.filter(
        (record) =>
          record.participationId !== participation.participationId,
      );

      onParticipationsChange(nextParticipations);

      if (
        editingParticipation?.participationId ===
        participation.participationId
      ) {
        setEditingParticipation(null);
      }
    } catch (deleteError) {
      console.error(
        'Error deleting member participation:',
        deleteError,
      );
      setError('No pudimos eliminar la participación.');
    } finally {
      setDeletingParticipationId(null);
    }
  }

  return (
    <div>
      <h4>Participantes</h4>

      {initialParticipations.length === 0 && (
        <p>Todavía no hay participantes registrados para este evento.</p>
      )}

      {initialParticipations.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">Socio</th>
              <th scope="col">Roles</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {initialParticipations.map((participation) => {
              const member = membersById.get(participation.memberId);

              return (
                <tr key={participation.participationId}>
                  <td>
                    {member?.displayName ?? participation.memberId}
                  </td>
                  <td>
                    {participation.roles
                      .map((role) => roleLabels[role])
                      .join(' · ')}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingParticipation(participation);
                        setFormOpen(false);
                        setError(null);
                      }}
                      disabled={
                        deletingParticipationId ===
                        participation.participationId
                      }
                    >
                      Editar
                    </button>{' '}
                    <button
                      type="button"
                      onClick={() => {
                        void handleDelete(participation);
                      }}
                      disabled={
                        deletingParticipationId ===
                        participation.participationId
                      }
                    >
                      {deletingParticipationId ===
                      participation.participationId
                        ? 'Eliminando...'
                        : 'Excluir'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {refreshing && <p>Actualizando participaciones...</p>}
      {error && <p className="form-error">{error}</p>}

      {!formOpen && !editingParticipation && (
        <button
          type="button"
          onClick={() => {
            setFormOpen(true);
            setError(null);
          }}
        >
          + Agregar participante
        </button>
      )}

      {formOpen && (
        <EventParticipationForm
          event={event}
          members={members}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            void refreshParticipations();
          }}
        />
      )}

      {editingParticipation && (
        <EventParticipationForm
          event={event}
          members={members}
          participation={editingParticipation}
          onClose={() => setEditingParticipation(null)}
          onSaved={() => {
            void refreshParticipations();
          }}
        />
      )}
    </div>
  );
}
