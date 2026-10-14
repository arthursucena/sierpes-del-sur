import { requireAuth } from '../auth/requireAuth.js';
import { getAdminFirestore } from '../firebase/admin.js';
import { authorizeLibraryRead } from '../../functions/src/library/authorizeLibraryRead.js';
import { createExternalStorage } from '../../functions/src/storage/externalStorage.js';
import { HttpsError } from '../../functions/src/transport/httpsError.js';
import { failure } from '../api/handler.js';

export async function readStoredPdf(request: Request) {
  if (request.method !== 'GET') {
    const response = failure('invalid-argument', 'Método no permitido.', 405);
    response.headers.set('Allow', 'GET'); return response;
  }
  try {
    const bookId = new URL(request.url).searchParams.get('bookId') ?? '';
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(bookId)) return failure('not-found', 'El libro no está disponible.', 404);
    const match = /^bytes=(\d+)-(\d+)$/.exec(request.headers.get('range') ?? '');
    const start = Number(match?.[1]); const end = Number(match?.[2]);
    if (!match || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end - start + 1 > 1024 * 1024) return failure('invalid-argument', 'El rango de lectura no es válido.', 416);
    const identity = request.headers.has('authorization') ? await requireAuth(request) : null;
    let authorization;
    try { authorization = await authorizeLibraryRead(getAdminFirestore(), {bookId, uid: identity?.uid ?? null}); }
    catch { return failure('permission-denied', 'No tenés acceso a este documento.', 403); }
    if (authorization.provider !== 'supabase' || !authorization.generation) return failure('unavailable', 'Este archivo necesita migrarse al almacenamiento externo.', 503);
    const etag = `"${authorization.generation}"`;
    if (request.headers.has('if-match') && request.headers.get('if-match') !== etag) return failure('failed-precondition', 'El documento cambió. Volvé a abrirlo.', 412);
    const store = createExternalStorage(process.env, fetch, 'pdf');
    const metadata = await store.info(authorization.path);
    if (metadata.generation !== authorization.generation || metadata.contentType !== 'application/pdf') return failure('unavailable', 'El archivo no es válido.', 503);
    if (start >= metadata.size) return failure('invalid-argument', 'El rango no es válido.', 416);
    const result = await store.range(authorization.path, start, end);
    if (result.total !== metadata.size) return failure('unavailable', 'El archivo cambió.', 503);
    return new Response(result.bytes, {status: 206, headers: {
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'application/pdf', 'Accept-Ranges': 'bytes', ETag: etag,
      'Content-Length': String(result.bytes.length),
      'Content-Range': `bytes ${start}-${start + result.bytes.length - 1}/${result.total}`,
    }});
  } catch (error) {
    const status = error instanceof HttpsError && error.code === 'not-found' ? 404 :
      error && typeof error === 'object' && 'status' in error && typeof error.status === 'number' ? error.status : 503;
    return failure(status === 401 ? 'unauthenticated' : 'unavailable', 'No pudimos abrir el documento. Intentá nuevamente.', status);
  }
}
