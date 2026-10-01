import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAccount } from '../features/auth/hooks/useAccount';
import { useAuth } from '../features/auth/hooks/useAuth';
import { signIn } from '../features/auth/services/authService';

interface LocationState {
  from?: {
    pathname?: string;
  };
}

function getDefaultDestination(role: 'member' | 'admin' | undefined): string {
  return role === 'admin' ? '/admin' : '/mi-legajo';
}

export function LoginPage() {
  const { user, loading: authLoading } = useAuth();
  const { account, loading: accountLoading } = useAccount();

  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = location.state as LocationState | null;
  const requestedDestination = state?.from?.pathname;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSubmitting(true);
    setError(null);

    try {
      const credential = await signIn(email.trim(), password);

      if (!credential.user.emailVerified) {
        navigate('/verificar-correo', {
          replace: true,
        });
      }
    } catch {
      setError('No pudimos iniciar sesión. Revisá tu correo y contraseña.');
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return <main className="page-shell">Cargando...</main>;
  }

  if (user && !user.emailVerified) {
    return <Navigate to="/verificar-correo" replace />;
  }

  if (user && accountLoading) {
    return <main className="page-shell">Verificando tu cuenta...</main>;
  }

  if (user) {
    const destination = requestedDestination ?? getDefaultDestination(account?.role);

    return <Navigate to={destination} replace />;
  }

  return (
    <main className="page-shell">
      <section className="auth-panel">
        <p className="eyebrow">Sierpes del Sur</p>
        <h1>Ingresar</h1>
        <p className="intro">Accedé a tu espacio como miembro de la comunidad.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Correo electrónico
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label>
            Contraseña
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting}>
            {submitting ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        <p>
          ¿Todavía no tenés una cuenta? <Link to="/registro">Crear cuenta</Link>
        </p>
      </section>
    </main>
  );
}
