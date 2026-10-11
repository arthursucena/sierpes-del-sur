import { useRef, useState, type FormEvent } from 'react';

import {
  updateMyMemberProfile,
  type MemberSocialProfile,
  type MemberProfileVisibilityPolicy,
} from '../services/memberProfileService';

interface Props {
  profile: MemberSocialProfile;
  onSaved: (profile: MemberSocialProfile) => void;
}

const privacyFields: {
  key: keyof MemberProfileVisibilityPolicy;
  label: string;
}[] = [
  { key: 'profile', label: 'Perfil' },
  { key: 'email', label: 'Correo electrónico' },
  { key: 'memberStatus', label: 'Estado de socio' },
  { key: 'joinedAt', label: 'Fecha de ingreso' },
  { key: 'activity', label: 'Actividad' },
  { key: 'eventParticipations', label: 'Eventos' },
  { key: 'weeklyTableAttendances', label: 'Mesas jugadas' },
];

function makeDraft(profile: MemberSocialProfile) {
  return {
    publicName: profile.publicName,
    bio: profile.bio,
    systems: profile.favoriteSystems.join('\n'),
    visibility: { ...profile.visibility },
  };
}

export function MemberProfileEditor({ profile, onSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [draft, setDraft] = useState(() => makeDraft(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setDraft(makeDraft(profile));
    setError(null);
    dialogRef.current?.showModal();
  }

  function close() {
    if (savingRef.current) return;
    dialogRef.current?.close();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;

    const systems = draft.systems
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
    const uniqueSystems = [...new Set(systems)];

    if (
      draft.publicName.trim().length > 80 ||
      draft.bio.trim().length > 1000 ||
      systems.length > 20 ||
      uniqueSystems.some((item) => item.length > 80)
    ) {
      setError('Revisá los límites de los campos.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(null);

    try {
      const result = await updateMyMemberProfile({
        publicName: draft.publicName.trim(),
        bio: draft.bio.trim(),
        favoriteSystems: uniqueSystems,
        visibility: { ...draft.visibility },
      });

      onSaved(result.profile);
      dialogRef.current?.close();
    } catch {
      setError('No pudimos guardar los cambios. Intentá nuevamente.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="member-profile-edit-trigger"
        aria-label="Editar mi perfil"
        title="Editar mi perfil"
        onClick={open}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z" />
        </svg>
      </button>

      <dialog
        ref={dialogRef}
        className="member-profile-dialog"
        aria-labelledby="member-profile-dialog-title"
        onCancel={(event) => {
          if (savingRef.current) event.preventDefault();
        }}
      >
        <form onSubmit={(event) => void save(event)}>
          <header className="member-profile-dialog__header">
            <h2 id="member-profile-dialog-title">Editar mi perfil</h2>
            <button
              type="button"
              aria-label="Cerrar"
              disabled={saving}
              onClick={close}
            >
              ×
            </button>
          </header>

          <label>
            Nombre social
            <input
              value={draft.publicName}
              maxLength={80}
              disabled={saving}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  publicName: event.target.value,
                }))
              }
            />
          </label>

          <label>
            Biografía
            <textarea
              rows={4}
              maxLength={1000}
              value={draft.bio}
              disabled={saving}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  bio: event.target.value,
                }))
              }
            />
          </label>

          <label>
            Sistemas favoritos (uno por línea)
            <textarea
              rows={4}
              value={draft.systems}
              disabled={saving}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  systems: event.target.value,
                }))
              }
            />
          </label>

          <fieldset disabled={saving}>
            <legend>Privacidad</legend>
            <p>Los datos privados no se muestran a otros socios.</p>
            {privacyFields.map(({ key, label }) => (
              <label key={key}>
                {label}
                <select
                  value={draft.visibility[key]}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      visibility: {
                        ...current.visibility,
                        [key]: event.target.value as 'members' | 'private',
                      },
                    }))
                  }
                >
                  <option value="private">Privado</option>
                  <option value="members">Visible para socios</option>
                </select>
              </label>
            ))}
          </fieldset>

          {error && <p className="form-error" role="alert">{error}</p>}

          <footer className="member-profile-dialog__actions">
            <button type="button" disabled={saving} onClick={close}>
              Cancelar
            </button>
            <button type="submit" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
