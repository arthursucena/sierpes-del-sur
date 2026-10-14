import { AuthPageLayout } from '../components/layout/AuthPageLayout';
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAccount } from '../features/auth/hooks/useAccount';
import { useAuth } from '../features/auth/hooks/useAuth';
import { signIn } from '../features/auth/services/authService';
import {
  finishMemberEntry,
  requestMemberEntry,
  useMemberEntry,
} from '../features/members/utils/memberEntryTransition';
const MemberEntryLoader = lazy(() =>
  import('../features/members/components/MemberEntryLoader').then((module) => ({
    default: module.MemberEntryLoader,
  })),
);

interface LocationState {
  from?: {
    pathname?: string;
  };
}

function getDefaultDestination(role: 'visitor' | 'member' | 'admin' | undefined): string {
  if (role === 'admin') {
    return '/admin';
  }

  if (role === 'member') {
    return '/mi-perfil';
  }

  return '/';
}

export function LoginPage() {
  const { user, loading: authLoading } = useAuth();
  const { account, loading: accountLoading } = useAccount();

  const location = useLocation();
  const navigate = useNavigate();

  const memberEntry = useMemberEntry();
  const [entryFinished, setEntryFinished] = useState(false);

  useEffect(() => {
    if (!user || memberEntry !== user.uid || entryFinished) {
      return;
    }

    const timer = window.setTimeout(() => {
      setEntryFinished(true);
      finishMemberEntry(user.uid);
    }, 15000);

    return () => window.clearTimeout(timer);
  }, [user, memberEntry, entryFinished]);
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

      if (credential.user.emailVerified) {
        requestMemberEntry(credential.user.uid);
      }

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

  if (user && (accountLoading || (account && account.uid !== user.uid))) {
    if (memberEntry === user.uid) {
      return (
        <Suspense
          fallback={
            <main className="auth-page">
              <p role="status">Preparando tu entrada...</p>
            </main>
          }
        >
          <MemberEntryLoader
            onComplete={() => {
              setEntryFinished(true);
              finishMemberEntry(user.uid);
            }}
          />
        </Suspense>
      );
    }
    return <main className="page-shell">Verificando tu cuenta...</main>;
  }

  if (user && memberEntry === user.uid && !entryFinished) {
    return (
      <Suspense
        fallback={
          <main className="auth-page">
            <p role="status">Preparando tu entrada...</p>
          </main>
        }
      >
        <MemberEntryLoader
          onComplete={() => {
            setEntryFinished(true);
            finishMemberEntry(user.uid);
          }}
        />
      </Suspense>
    );
  }

  if (user) {
    const currentAccount = account?.uid === user.uid ? account : null;
    const destination = requestedDestination ?? getDefaultDestination(currentAccount?.role);

    return <Navigate to={destination} replace />;
  }

  return (
    <AuthPageLayout>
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
    </AuthPageLayout>
  );
}
