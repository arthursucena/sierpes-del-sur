import { HttpsError } from '../../functions/src/transport/httpsError.js';
import { AuthenticationError, requireAuth, type AuthenticatedIdentity } from '../auth/requireAuth.js';

export type Operation = (data: unknown, identity: AuthenticatedIdentity) => Promise<unknown>;
const MAX_BODY_BYTES = 128 * 1024;
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const statusByCode: Record<string, number> = {
  'invalid-argument': 400, unauthenticated: 401, 'permission-denied': 403,
  'not-found': 404, 'already-exists': 409, 'failed-precondition': 409,
  aborted: 409, 'resource-exhausted': 429, cancelled: 499,
  'out-of-range': 400, unimplemented: 501, internal: 500,
  unavailable: 503, 'deadline-exceeded': 504, unknown: 500,
};
export function failure(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status, headers });
}

async function readData(request: Request, legacy: boolean): Promise<unknown> {
  const maximum = legacy ? 4096 : MAX_BODY_BYTES;
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AuthenticationError(415, 'Enviá una solicitud JSON.');
  }
  const declared = request.headers.get('content-length');
  if (declared && Number(declared) > maximum) {
    throw new AuthenticationError(413, 'La solicitud es demasiado grande.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new AuthenticationError(400, 'La solicitud no es válida.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        throw new AuthenticationError(413, 'La solicitud es demasiado grande.');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const buffer = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
  let body: unknown;
  try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer)); }
  catch { throw new AuthenticationError(400, 'La solicitud no es válida.'); }
  if (legacy) body = { data: body };
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(key => key !== 'data') || !('data' in body)) {
    throw new AuthenticationError(400, 'La solicitud no es válida.');
  }
  const data = body.data;
  if (data !== null && (typeof data !== 'object' || Array.isArray(data))) {
    throw new AuthenticationError(400, 'La solicitud no es válida.');
  }
  // Reject document paths before any Admin SDK access.
  for (const [key, value] of Object.entries(data ?? {})) {
    if (key.endsWith('Id') && (typeof value !== 'string' ||
        !value.trim() || value.length > 256 || value.includes('/') || value === '.' || value === '..')) {
      throw new AuthenticationError(400, 'El identificador no es válido.');
    }
  }
  return data;
}

export function createApiHandler(
  operations: Record<string, Operation>,
  authenticate: typeof requireAuth = requireAuth,
) {
  return async (request: Request, forcedOperation?: string): Promise<Response> => {
    if (request.method !== 'POST') {
      const response = failure('invalid-argument', 'Método no permitido.', 405);
      response.headers.set('Allow', 'POST');
      return response;
    }
    const url = new URL(request.url);
    const routeSegment = url.pathname.replace(/^\/api\/rpc\//, '');
    const isDynamicRoutePlaceholder =
      routeSegment === '[operation]' ||
      routeSegment.toLowerCase() === '%5boperation%5d';

    const routeName = isDynamicRoutePlaceholder
      ? url.searchParams.get('operation') ?? ''
      : routeSegment;
    const name = forcedOperation ?? routeName;
    const storage = ['uploadMyAvatar', 'getMemberAvatar', 'attachLibraryPdf'];
    const operation = Object.prototype.hasOwnProperty.call(operations, name) ? operations[name] : undefined;
    if (!operation && !storage.includes(name)) return failure('not-found', 'La operación no existe.', 404);
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) {
      return failure('permission-denied', 'El origen de la solicitud no está permitido.', 403);
    }
    try {
      const identity = await authenticate(request);
      const data = await readData(request, Boolean(forcedOperation));
      if (!operation) return failure('unavailable', 'Esta función necesita un servicio de archivos compatible con el plan gratuito.', 503);
      const result = await operation(data, identity);
      return Response.json(forcedOperation ? result : { data: result }, { headers });
    } catch (error) {
      if (error instanceof AuthenticationError) {
        const code = error.status === 401 ? 'unauthenticated' : error.status === 403 ? 'permission-denied' : error.status === 503 ? 'unavailable' : 'invalid-argument';
        return failure(code, error.message, error.status);
      }
      if (error instanceof HttpsError) {
        return failure(error.code, error.message, statusByCode[error.code] ?? 500);
      }
      // Never log request bodies, tokens, or raw exceptions containing personal data.
      console.error('API operation failed', { operation: name });
      return failure('internal', 'No pudimos completar la solicitud. Volvé a intentar.', 500);
    }
  };
}
