import catalog from '../../functions/src/library/driveCatalog.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { AuthorizationWindow } from './authorizationWindow.js';

const authorizationWindows = new WeakMap<typeof fetch, AuthorizationWindow>();

const allowedFiles = new Set(catalog.fileIds);
export const MAX_RANGE_BYTES = 1024 * 1024;
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

class ReaderError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function failure(status: number, message: string) {
  return Response.json({ message }, { status, headers });
}

/** Only canonical, bounded byte ranges are accepted; arbitrary URLs are never proxied. */
export function parseReaderRequest(request: Request) {
  const id = new URL(request.url).searchParams.get('bookId');
  const fileId = /^drive_([A-Za-z0-9_-]{10,128})$/.exec(id ?? '')?.[1];
  if (!fileId || !allowedFiles.has(fileId)) {
    throw new ReaderError(404, 'El libro no está disponible.');
  }
  const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.get('range') ?? '');
  const begin = Number(range?.[1]);
  const end = Number(range?.[2]);
  if (
    !range ||
    !Number.isSafeInteger(begin) ||
    !Number.isSafeInteger(end) ||
    begin < 0 ||
    end < begin ||
    end - begin + 1 > MAX_RANGE_BYTES
  ) {
    throw new ReaderError(416, 'El rango de lectura no es válido.');
  }
  return { fileId, begin, end };
}

async function authorize(request: Request, fetcher: typeof fetch, env: NodeJS.ProcessEnv) {
  const authorization = request.headers.get('authorization');
  const token = /^Bearer ([A-Za-z0-9_.-]{100,8192})$/.exec(authorization ?? '')?.[1];
  if (!token) throw new ReaderError(401, 'Ingresá con tu cuenta verificada.');
  const apiKey = env.VITE_FIREBASE_API_KEY;
  const project = env.VITE_FIREBASE_PROJECT_ID;
  if (!apiKey || !project || !/^[a-z0-9-]+$/.test(project)) {
    throw new ReaderError(503, 'El lector no está disponible temporalmente.');
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20000)]);
  // Firebase verifies the token against this project; never trust decoded JWT claims.
  const identity = await fetcher(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      signal,
    },
  );
  if (!identity.ok)
    throw new ReaderError(identity.status >= 500 ? 503 : 401, 'Ingresá con tu cuenta verificada.');
  const result = record(await identity.json());
  const users = Array.isArray(result.users) ? result.users : [];
  const user = record(users[0]);
  if (
    users.length !== 1 ||
    user?.emailVerified !== true ||
    user.disabled === true ||
    typeof user.localId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(user.localId)
  ) {
    throw new ReaderError(401, 'Ingresá con tu cuenta verificada.');
  }
  const base = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;
  async function read(path: string) {
    // Use the user's token, retaining the existing Firestore security rules.
    const response = await fetcher(`${base}/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    if (!response.ok)
      throw new ReaderError(
        response.status >= 500 ? 503 : 403,
        'La lectura está disponible para socios activos y administradores.',
      );
    return record(record(await response.json()).fields);
  }
  const account = await read(`accounts/${user.localId}`);
  if (record(account.role).stringValue === 'admin') return;
  const memberId = record(account.memberId).stringValue;
  if (
    record(account.role).stringValue !== 'member' ||
    typeof memberId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,150}$/.test(memberId)
  ) {
    throw new ReaderError(403, 'La lectura está disponible para socios activos y administradores.');
  }
  const member = await read(`members/${memberId}`);
  if (record(member.status).stringValue !== 'active') {
    throw new ReaderError(403, 'Necesitás ser socio activo para leer este material.');
  }
}

/** No files are stored: each authorized request fetches at most 1 MiB from Drive. */
export async function readDrivePdf(
  request: Request,
  fetcher: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Response> {
  if (request.method !== 'GET') {
    return Response.json(
      { message: 'Método no permitido.' },
      {
        status: 405,
        headers: { ...headers, Allow: 'GET' },
      },
    );
  }
  try {
    const { fileId, begin, end } = parseReaderRequest(request);
    const token = request.headers.get('authorization') ?? '';
    let validUntil = 0;
    try {
      const payload = record(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()));
      if (typeof payload.exp === 'number') validUntil = payload.exp * 1000;
    } catch {
      /* Unrecognized token formats always undergo full verification. */
    }
    let window = authorizationWindows.get(fetcher);
    if (!window) {
      window = new AuthorizationWindow();
      authorizationWindows.set(fetcher, window);
    }
    const key = createHash('sha256')
      .update(`${env.VITE_FIREBASE_PROJECT_ID}:${env.VITE_FIREBASE_API_KEY}:${token}`)
      .digest('hex');
    // Decoded expiration only shortens reuse; identity and permissions are verified first.
    await window.verify(key, validUntil, () => authorize(request, fetcher, env));
    const controller = new AbortController();
    const signal = AbortSignal.any([request.signal, controller.signal, AbortSignal.timeout(25000)]);
    const source = await fetcher(
      `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`,
      { headers: { Range: `bytes=${begin}-${end}` }, signal },
    );
    const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(source.headers.get('content-range') ?? '');
    const start = Number(range?.[1]);
    const finish = Number(range?.[2]);
    const total = Number(range?.[3]);
    const valid =
      source.status === 206 &&
      range &&
      start === begin &&
      Number.isSafeInteger(total) &&
      total > 0 &&
      finish === Math.min(end, total - 1) &&
      finish >= start;
    if (!valid || !source.body) {
      await source.body?.cancel();
      controller.abort();
      throw new ReaderError(
        source.status === 416 ? 416 : 502,
        'El archivo original no está disponible para lectura. Intentá más tarde.',
      );
    }
    const length = finish - start + 1;
    const bytes = new Uint8Array(length);
    const reader = source.body.getReader();
    let offset = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (offset + value.length > length) throw new Error('Invalid upstream length');
        bytes.set(value, offset);
        offset += value.length;
      }
      if (
        offset !== length ||
        (begin === 0 && new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-')
      ) {
        throw new Error('Invalid upstream PDF');
      }
    } finally {
      await reader.cancel();
      controller.abort();
    }
    return new Response(bytes, {
      status: 206,
      headers: {
        ...headers,
        'Content-Type': 'application/pdf',
        'Accept-Ranges': 'bytes',
        'Content-Length': String(length),
        'Content-Range': `bytes ${start}-${finish}/${total}`,
      },
    });
  } catch (error) {
    return error instanceof ReaderError
      ? failure(error.status, error.message)
      : failure(502, 'No pudimos abrir el documento. Intentá nuevamente.');
  }
}
