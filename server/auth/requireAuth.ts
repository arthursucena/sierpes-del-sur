import { getAdminAuth, ServerConfigurationError } from '../firebase/admin.js';

export interface AuthenticatedIdentity {
  uid: string;
  email: string;
  emailVerified: true;
}

export class AuthenticationError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AuthenticationError';
    this.status = status;
  }
}

export async function requireAuth(
  request: Request,
): Promise<AuthenticatedIdentity> {
  const authorization = request.headers.get('authorization');

  if (!authorization?.startsWith('Bearer ')) {
    throw new AuthenticationError(401, 'Tenés que iniciar sesión.');
  }

  const token = authorization.slice(7).trim();

  if (!token || token.length > 8192) {
    throw new AuthenticationError(401, 'Token de autenticación inválido.');
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(token, true);

    if (
      typeof decoded.email !== 'string' ||
      decoded.email_verified !== true
    ) {
      throw new AuthenticationError(
        403,
        'Tenés que verificar tu correo electrónico.',
      );
    }

    return {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: true,
    };
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }

    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    const invalidToken = typeof code === 'string' && [
      'auth/id-token-expired', 'auth/id-token-revoked', 'auth/invalid-id-token',
      'auth/argument-error', 'auth/user-disabled', 'auth/user-not-found',
    ].includes(code);
    if (error instanceof ServerConfigurationError || !invalidToken) {
      throw new AuthenticationError(503, 'El servicio no está disponible temporalmente.');
    }
    throw new AuthenticationError(
      401,
      'Tu sesión no es válida. Iniciá sesión nuevamente.',
    );
  }
}
