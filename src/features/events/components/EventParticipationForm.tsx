import { useRef, useState, type FormEvent } from 'react';

import {
  getMemberParticipation,
  recordMemberParticipation,
  type EventParticipationResult,
} from '../../members/services/memberParticipationService';
import type { ClubRole, Member } from '../../members/types/member';
import type { Event } from '../types/event';

interface EventParticipationFormProps {
  event: Event;
  members: Member[];
  participation?: EventParticipationResult;
  onClose: () => void;
  onSaved?: () => void;
}

const participationRoles: Array<{
  value: ClubRole;
  label: string;
}> = [
  { value: 'player', label: 'Jugador/a' },
  { value: 'game-master', label: 'Director/a de juego' },
  { value: 'assistant', label: 'Asistente' },
  { value: 'staff', label: 'Staff' },
  { value: 'stand', label: 'Stand' },
  { value: 'guest-club', label: 'Club invitado' },
  { value: 'member', label: 'Miembro' },
];

export function EventParticipationForm({
  event,
  members,
  participation,
  onClose,
  onSaved,
}: EventParticipationFormProps) {
  const activeMembers = members.filter(
    (member) => member.status === 'active',
  );
  const editing = participation !== undefined;

  const [memberId, setMemberId] = useState(
    participation?.memberId ?? '',
  );
  const [roles, setRoles] = useState<ClubRole[]>(
    participation?.roles ?? ['player'],
  );
  const [saving, setSaving] = useState(false);
  const [loadingParticipation, setLoadingParticipation] =
    useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectionRequestRef = useRef(0);

  const selectedMember = members.find(
    (member) => member.id === memberId,
  );

  async function handleMemberChange(nextMemberId: string) {
    const requestId = ++selectionRequestRef.current;

    setMemberId(nextMemberId);
    setError(null);

    if (!nextMemberId) {
      setRoles(['player']);
      setLoadingParticipation(false);
      return;
    }

    setLoadingParticipation(true);

    try {
      const existingParticipation =
        await getMemberParticipation(
          event.id,
          nextMemberId,
        );

      if (requestId !== selectionRequestRef.current) {
        return;
      }

      if (existingParticipation) {
        setMemberId('');
        setRoles(['player']);
        setError(
          'Este socio ya participa del evento. Usá Editar desde la lista.',
        );
        return;
      }

      setRoles(['player']);
    } catch (loadError) {
      if (requestId !== selectionRequestRef.current) {
        return;
      }

      console.error(
        'Error checking member participation:',
        loadError,
      );
      setMemberId('');
      setRoles(['player']);
      setError(
        'No pudimos verificar la participación del socio.',
      );
    } finally {
      if (requestId === selectionRequestRef.current) {
        setLoadingParticipation(false);
      }
    }
  }

  async function handleSubmit(
    submitEvent: FormEvent<HTMLFormElement>,
  ) {
    submitEvent.preventDefault();

    if (!memberId) {
      setError('Seleccioná un socio.');
      return;
    }

    if (roles.length === 0) {
      setError('Seleccioná al menos un rol.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await recordMemberParticipation(
        event.id,
        memberId,
        roles,
      );

      onSaved?.();
      onClose();
    } catch (submitError) {
      console.error(
        'Error recording member participation:',
        submitError,
      );
      setError(
        editing
          ? 'No pudimos actualizar la participación.'
          : 'No pudimos registrar la participación.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h4>
        {editing
          ? 'Editar participación'
          : 'Agregar participante'}
      </h4>

      <p>{event.title}</p>

      <form onSubmit={handleSubmit}>
        {editing ? (
          <p>
            <strong>Socio:</strong>{' '}
            {selectedMember?.displayName ?? memberId}
          </p>
        ) : (
          <label>
            Socio
            <select
              value={memberId}
              onChange={(changeEvent) => {
                void handleMemberChange(
                  changeEvent.target.value,
                );
              }}
              disabled={saving || loadingParticipation}
            >
              <option value="">Seleccionar socio</option>

              {activeMembers.map((member) => (
                <option
                  key={member.id}
                  value={member.id}
                >
                  {member.displayName}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset
          disabled={
            saving ||
            loadingParticipation ||
            !memberId
          }
        >
          <legend>Roles</legend>

          {participationRoles.map((participationRole) => (
            <label key={participationRole.value}>
              <input
                type="checkbox"
                checked={roles.includes(
                  participationRole.value,
                )}
                onChange={(changeEvent) => {
                  setRoles((currentRoles) => {
                    if (changeEvent.target.checked) {
                      return currentRoles.includes(
                        participationRole.value,
                      )
                        ? currentRoles
                        : [
                            ...currentRoles,
                            participationRole.value,
                          ];
                    }

                    return currentRoles.filter(
                      (currentRole) =>
                        currentRole !==
                        participationRole.value,
                    );
                  });
                }}
              />
              {participationRole.label}
            </label>
          ))}
        </fieldset>

        {loadingParticipation && (
          <p>Verificando participación...</p>
        )}

        {error && (
          <p className="form-error">{error}</p>
        )}

        <button
          type="submit"
          disabled={
            saving ||
            loadingParticipation ||
            !memberId ||
            (!editing && activeMembers.length === 0)
          }
        >
          {saving
            ? 'Guardando...'
            : editing
              ? 'Guardar cambios'
              : 'Agregar participante'}
        </button>

        <button
          type="button"
          onClick={onClose}
          disabled={saving}
        >
          Cancelar
        </button>
      </form>
    </div>
  );
}
