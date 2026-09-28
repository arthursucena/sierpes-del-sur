import { useEffect, useState } from 'react';

import { useAccount } from '../features/auth/hooks/useAccount';
import { signOutCurrentUser } from '../features/auth/services/authService';
import { getMember } from '../features/members/services/memberService';
import type { Member } from '../features/members/types/member';

export function MemberProfilePage() {
  const { account, linkStatus, loading: accountLoading, error: accountError } = useAccount();

  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMember() {
      if (accountLoading || !account?.memberId) {
        return;
      }

      try {
        setLoading(true);
        setError(null);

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
          setMember(null);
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
  }, [account?.memberId, accountLoading]);

  if (accountLoading || loading) {
    return <main className="page-shell">Cargando legajo...</main>;
  }

  if (linkStatus === 'no-member') {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Tu cuenta está verificada</h1>

        <p className="intro">
          Todavía no encontramos un legajo de Sierpes del Sur asociado a tu correo.
        </p>

        <p>
          Si ya sos miembro, un administrador puede revisar tu legajo y confirmar que tenga el mismo
          correo que usaste para registrarte.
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
        <h1>Necesitamos revisar tu legajo</h1>

        <p className="intro">
          Encontramos más de un legajo asociado a tu correo y no podemos elegir uno automáticamente.
        </p>

        <p>Un administrador de Sierpes del Sur tiene que resolver la vinculación.</p>

        <button type="button" onClick={() => void signOutCurrentUser()}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  if (accountError) {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Mi legajo</h1>

        <p className="form-error" role="alert">
          {accountError}
        </p>

        <button type="button" onClick={() => void signOutCurrentUser()}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  if (!account?.memberId) {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Mi legajo</h1>

        <p className="form-error" role="alert">
          Tu cuenta todavía no está vinculada a un legajo.
        </p>

        <button type="button" onClick={() => void signOutCurrentUser()}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  if (error || !member) {
    return (
      <main className="page-shell">
        <p className="eyebrow">Área de miembros</p>
        <h1>Mi legajo</h1>

        <p className="form-error" role="alert">
          {error ?? 'No pudimos cargar tu legajo.'}
        </p>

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
