import { PDFDataRangeTransport } from 'pdfjs-dist';
import { firebaseAuth } from '../../../services/firebase/auth';

export const DRIVE_PDF_CHUNK_BYTES = 262144;
const MAX_REQUEST_BYTES = 1024 * 1024;

async function readRange(
  bookId: string,
  uid: string | null,
  begin: number,
  end: number,
  signal: AbortSignal,
  endpoint = '/api/library/read',
  expectedEtag: string | null = null,
) {
  const user = firebaseAuth.currentUser;
  if (uid !== null && (!user || user.uid !== uid || !user.emailVerified)) {
    throw new Error('Ingresá con tu cuenta verificada para leer este material.');
  }
  const token = uid !== null && user ? await user.getIdToken() : null;
  const response = await fetch(`${endpoint}?bookId=${encodeURIComponent(bookId)}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), Range: `bytes=${begin}-${end - 1}`, ...(expectedEtag ? { 'If-Match': expectedEtag } : {}) },
    cache: 'no-store',
    signal,
  });
  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? 'Ingresá con tu cuenta verificada para leer este material.'
        : response.status === 403
          ? 'La lectura está disponible para socios activos y administradores.'
          : 'El archivo original no está disponible. Intentá nuevamente más tarde.',
    );
  }
  const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
  const total = Number(range?.[3]);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (
    (expectedEtag !== null && response.headers.get('etag') !== expectedEtag) ||
    !range ||
    Number(range[1]) !== begin ||
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    Number(range[2]) !== Math.min(end, total) - 1 ||
    bytes.length !== Number(range[2]) - begin + 1 ||
    (uid !== null && firebaseAuth.currentUser?.uid !== uid)
  ) {
    throw new Error('No pudimos verificar el documento.');
  }
  return { bytes, total, etag: response.headers.get('etag') };
}

/** PDF.js receives only requested ranges, never a Drive URL or a complete download. */
class DrivePdfTransport extends PDFDataRangeTransport {
  private readonly controller: AbortController;
  private readonly bookId: string;
  private readonly uid: string | null;
  private readonly endpoint: string;
  private readonly etag: string | null;
  private readonly reportError: (error: Error) => void;

  constructor(
    length: number,
    initialData: Uint8Array,
    bookId: string,
    uid: string | null,
    controller: AbortController,
    reportError: (error: Error) => void,
    endpoint = '/api/library/read',
    etag: string | null = null,
  ) {
    super(length, initialData, true);
    this.controller = controller;
    this.bookId = bookId;
    this.uid = uid;
    this.reportError = reportError;
    this.endpoint = endpoint;
    this.etag = etag;
  }

  requestDataRange(begin: number, end: number): void {
    void this.loadRange(begin, end).catch((error: unknown) => {
      if (this.controller.signal.aborted) return;
      this.reportError(error instanceof Error ? error : new Error('No pudimos leer esta página.'));
      this.abort();
    });
  }

  private async loadRange(begin: number, end: number) {
    if (begin < 0 || end > this.length || end <= begin)
      throw new Error('Rango de lectura inválido.');
    const data = new Uint8Array(end - begin);
    for (let offset = begin; offset < end; offset += MAX_REQUEST_BYTES) {
      const result = await readRange(
        this.bookId,
        this.uid,
        offset,
        Math.min(offset + MAX_REQUEST_BYTES, end),
        this.controller.signal,
        this.endpoint,
        this.etag,
      );
      if (result.total !== this.length) throw new Error('El documento cambió. Volvé a abrirlo.');
      data.set(result.bytes, offset - begin);
    }
    if (!this.controller.signal.aborted) this.onDataRange(begin, data);
  }

  abort(): void {
    this.controller.abort();
  }
}

export async function createDrivePdfTransport(
  bookId: string,
  uid: string | null,
  controller: AbortController,
  reportError: (error: Error) => void,
  endpoint = '/api/library/read',
) {
  const initial = await readRange(bookId, uid, 0, DRIVE_PDF_CHUNK_BYTES, controller.signal, endpoint);
  return new DrivePdfTransport(initial.total, initial.bytes, bookId, uid, controller, reportError, endpoint, initial.etag);
}
