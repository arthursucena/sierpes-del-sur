import { useAuth } from '../features/auth/hooks/useAuth';
import { signOutCurrentUser } from '../features/auth/services/authService';

export function MemberProfilePage() {
  const { user } = useAuth();

  return (
    <main className="page-shell">
      <p className="eyebrow">Área de miembros</p>
      <h1>Mi legajo</h1>
      <p className="intro">Sesión iniciada como {user?.email}.</p>

      <button type="button" onClick={() => void signOutCurrentUser()}>
        Cerrar sesión
      </button>
    </main>
  );
}
