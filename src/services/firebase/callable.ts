import { firebaseAuth } from './auth';

export class ApiError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = `functions/${code}`;
  }
}

/** Keep the existing typed service contract while using same-origin HTTP APIs. */
export function httpsCallable<Input = unknown, Output = unknown>(_functions: unknown, name: string) {
  return async (data?: Input): Promise<{ data: Output }> => {
    const user = firebaseAuth.currentUser;
    if (!user) throw new ApiError('unauthenticated', 'Tenés que iniciar sesión.');
    const token = await user.getIdToken();
    let response: Response;
    try {
      response = await fetch(`/api/rpc/${encodeURIComponent(name)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ data: data ?? null }),
        signal: AbortSignal.timeout(30000),
        credentials: 'same-origin',
      });
    } catch { throw new ApiError('unavailable', 'No pudimos conectar. Volvé a intentar.'); }
    let body;
    try { body = await response.json(); }
    catch { throw new ApiError('unavailable', 'El servicio no está disponible temporalmente.'); }
    if (!response.ok) {
      throw new ApiError(body.error?.code ?? 'internal', body.error?.message ?? 'No pudimos completar la solicitud.');
    }
    if (!body || typeof body !== 'object' || !('data' in body)) {
      throw new ApiError('internal', 'La respuesta del servicio no es válida.');
    }
    return { data: body.data as Output };
  };
}
