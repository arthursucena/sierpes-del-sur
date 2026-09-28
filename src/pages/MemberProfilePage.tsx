import { useEffect, useState } from 'react';

import { useAuth } from '../features/auth/hooks/useAuth';
import { getAccount } from '../features/auth/services/accountService';
import { signOutCurrentUser } from '../features/auth/services/authService';
import { getMember } from '../features/members/services/memberService';
import type { Member } from '../features/members/types/member';

export function MemberProfilePage() {
  const { user } = useAuth();

  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMember() {
      if (!user) {
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const account = await getAccount(user.uid);

        if (!account?.memberId) {
          throw new Error('Authenticated account is not linked to a member');
        }

        const memberRecord = await getMember(account.memberId);

        if (!memberRecord) {
          throw new Error('Member record was not found');
        }

        if (active) {
          setMember(memberRecord);
        }
      } catch (loadError) {
        console.error('Error loading member profile:', loadError);

        if (active) {
          setError('No pudimos cargar tu legajo.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMember();

    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return <main className="page-shell">Cargando legajo...</main>;
  }

  if (error || !member) {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Mi legajo</h1>
        <p className="form-error">{error ?? 'No pudimos cargar tu legajo.'}</p>

        <button type="button" onClick={() => void signOutCurrentUser()}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <p className="eyebrow">Área de miembros</p>
      <h1>{member.displayName}</h1>

      <p className="intro">Tu legajo de Sierpes del Sur.</p>

      <dl>
        <dt>Correo</dt>
        <dd>{member.email}</dd>

        <dt>Estado</dt>
        <dd>{member.status === 'active' ? 'Activo' : 'Inactivo'}</dd>

        <dt>Alta del legajo</dt>
        <dd>{member.joinedAt}</dd>
      </dl>

      <button type="button" onClick={() => void signOutCurrentUser()}>
        Cerrar sesión
      </button>
    </main>
  );
}
