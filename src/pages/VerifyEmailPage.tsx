import { AuthPageLayout } from '../components/layout/AuthPageLayout';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';

import { useAuth } from '../features/auth/hooks/useAuth';
import {
  refreshCurrentUser,
  sendVerificationToCurrentUser,
  signOutCurrentUser,
} from '../features/auth/services/authService';

export function VerifyEmailPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return <main className="page-shell">Cargando...</main>;
  }

  if (!user) {
    return <Navigate to="/ingresar" replace />;
  }

  if (user.emailVerified) {
    return <Navigate to="/mi-perfil" replace />;
  }

  async function handleSendVerification() {
    try {
      setSending(true);
      setError(null);
      setMessage(null);

      await sendVerificationToCurrentUser();
      setSent(true);
      setMessage('Te enviamos un nuevo enlace de verificación.');
    } catch (sendError) {
      console.error('Error sending verification email:', sendError);
      setError('No pudimos enviar el correo de verificación.');
    } finally {
      setSending(false);
    }
  }

  async function handleCheckVerification() {
    try {
      setChecking(true);
      setError(null);
      setMessage(null);

      const currentUser = await refreshCurrentUser();

      if (currentUser.emailVerified) {
        navigate('/mi-perfil', { replace: true });
        return;
      }

      setMessage('Tu correo todavía figura como no verificado.');
    } catch (checkError) {
      console.error('Error refreshing verification status:', checkError);
      setError('No pudimos comprobar el estado de verificación.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <AuthPageLayout>
      <p className="eyebrow">Verificación de cuenta</p>
      <h1>Verificá tu correo</h1>

      <p className="intro">
        Para proteger tu identidad y tu legajo, necesitamos confirmar que tenés acceso a
        {user.email ? ` ${user.email}` : ' tu dirección de correo'}.
      </p>

      <button
        type="button"
        onClick={() => void handleCheckVerification()}
        disabled={checking || sending}
      >
        {checking ? 'Comprobando...' : 'Ya verifiqué mi correo'}
      </button>

      <button
        type="button"
        onClick={() => void handleSendVerification()}
        disabled={sending || checking}
      >
        {sending ? 'Enviando...' : sent ? 'Reenviar correo' : 'Enviar correo de verificación'}
      </button>

      {message && <p>{message}</p>}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <button type="button" onClick={() => void signOutCurrentUser()}>
        Cerrar sesión
      </button>
    </AuthPageLayout>
  );
}
