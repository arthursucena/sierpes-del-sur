import { AuthPageLayout } from '../components/layout/AuthPageLayout';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { useAuth } from '../features/auth/hooks/useAuth';
import { register } from '../features/auth/services/authService';

export function RegisterPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return <main className="page-shell">Cargando...</main>;
  }

  if (user) {
    return <Navigate to={user.emailVerified ? '/mi-perfil' : '/verificar-correo'} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (password !== passwordConfirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      await register({ email, password });
      navigate('/verificar-correo', { replace: true });
    } catch (registrationError) {
      console.error('Error registering account:', registrationError);
      setError('No pudimos crear la cuenta. Revisá los datos e intentá nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageLayout>
      <p className="eyebrow">Miembros</p>
      <h1>Crear cuenta</h1>
      <p className="intro">
        La cuenta te permite acceder a las herramientas para miembros. Crear una cuenta no genera
        automáticamente un legajo del club.
      </p>

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="registration-email">Correo</label>
          <input
            id="registration-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            required
          />
        </div>

        <div>
          <label htmlFor="registration-password">Contraseña</label>
          <input
            id="registration-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            minLength={8}
            required
          />
        </div>

        <div>
          <label htmlFor="registration-password-confirmation">Repetir contraseña</label>
          <input
            id="registration-password-confirmation"
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            value={passwordConfirmation}
            onChange={(event) => setPasswordConfirmation(event.target.value)}
            disabled={submitting}
            minLength={8}
            required
          />
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <p>
        ¿Ya tenés una cuenta? <Link to="/ingresar">Ingresar</Link>
      </p>
    </AuthPageLayout>
  );
}
