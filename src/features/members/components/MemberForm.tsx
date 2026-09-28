import { useState, type FormEvent } from 'react';

import { createMember } from '../services/memberService';
import type { CreateMemberInput } from '../types/member';

interface MemberFormProps {
  onCreated: () => Promise<void>;
}

const initialForm: CreateMemberInput = {
  displayName: '',
  email: '',
  status: 'active',
  joinedAt: '',
};

export function MemberForm({ onCreated }: MemberFormProps) {
  const [form, setForm] = useState<CreateMemberInput>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const displayName = form.displayName.trim();
    const email = form.email.trim();

    if (!displayName || !email || !form.joinedAt) {
      setError('Completá nombre, correo y fecha de alta.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      await createMember({
        ...form,
        displayName,
        email,
      });

      setForm(initialForm);
      await onCreated();
    } catch (submitError) {
      console.error('Error creating member:', submitError);
      setError('No pudimos crear el legajo.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="member-display-name">Nombre</label>
        <input
          id="member-display-name"
          name="displayName"
          type="text"
          autoComplete="name"
          value={form.displayName}
          onChange={(event) =>
            setForm((current) => ({ ...current, displayName: event.target.value }))
          }
          disabled={submitting}
          required
        />
      </div>

      <div>
        <label htmlFor="member-email">Correo</label>
        <input
          id="member-email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          disabled={submitting}
          required
        />
      </div>

      <div>
        <label htmlFor="member-status">Estado</label>
        <select
          id="member-status"
          name="status"
          value={form.status}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              status: event.target.value === 'inactive' ? 'inactive' : 'active',
            }))
          }
          disabled={submitting}
        >
          <option value="active">Activo</option>
          <option value="inactive">Inactivo</option>
        </select>
      </div>

      <div>
        <label htmlFor="member-joined-at">Alta del legajo</label>
        <input
          id="member-joined-at"
          name="joinedAt"
          type="date"
          value={form.joinedAt}
          onChange={(event) => setForm((current) => ({ ...current, joinedAt: event.target.value }))}
          disabled={submitting}
          required
        />
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Creando...' : 'Crear legajo'}
      </button>
    </form>
  );
}
