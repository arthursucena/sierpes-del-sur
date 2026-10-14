import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { useAccount } from '../../auth/hooks/useAccount';

/** Only mount member-data loaders once the account has a usable member identity. */
export function MemberIdentityGate({ children }: { children: (memberId: string) => ReactNode }) {
  const { account, linkStatus, loading, error } = useAccount();
  const { user, loading: authLoading } = useAuth();
  if (loading || authLoading || (account && user && account.uid !== user.uid))
    return (
      <main className="member-access">
        <p role="status">Verificando tu espacio...</p>
      </main>
    );
  if (
    !error &&
    linkStatus !== 'duplicate-member' &&
    (account?.role === 'member' || account?.role === 'admin') &&
    account.memberId
  )
    return children(account.memberId);
  const isAdmin = account?.role === 'admin';
  const title = error
    ? 'No pudimos verificar tu cuenta'
    : linkStatus === 'duplicate-member'
      ? 'Necesitamos revisar tu identidad'
      : isAdmin
        ? 'Tu puesto de administración.'
        : 'Tu cuenta está verificada.';
  const message =
    error ||
    (linkStatus === 'duplicate-member'
      ? 'Encontramos más de un legajo asociado a tu correo. La administración debe revisar el vínculo antes de mostrar información personal.'
      : isAdmin
        ? 'Esta cuenta tiene acceso a la administración. Para acceder al perfil personal, la comunidad y el legajo necesita estar vinculada a un socio del club.'
        : 'Todavía no hay un legajo de socio vinculado a tu cuenta. Cuando el club complete ese vínculo, tu perfil y tu historia aparecerán acá.');
  return (
    <main className="member-access">
      <p className="eyebrow">LA GUARIDA / ACCESO PERSONAL</p>
      <h1>{title}</h1>
      <p>{message}</p>
      <div>
        {isAdmin && (
          <Link className="member-action" to="/admin">
            Abrir administración
          </Link>
        )}
        <Link className="member-action" to="/mesas">
          Explorar las mesas
        </Link>
      </div>
    </main>
  );
}
