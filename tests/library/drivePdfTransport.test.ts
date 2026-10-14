import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  currentUser: null as null | {
    uid: string;
    emailVerified: boolean;
    getIdToken: () => Promise<string>;
  },
}));
vi.mock('../../src/services/firebase/auth', () => ({ firebaseAuth: state }));
vi.mock('pdfjs-dist', () => ({
  PDFDataRangeTransport: class {
    length: number;
    initialData: Uint8Array;
    onDataRange = vi.fn();
    constructor(length: number, data: Uint8Array) {
      this.length = length;
      this.initialData = data;
    }
  },
}));
import { createDrivePdfTransport } from '../../src/features/library/services/drivePdfTransport';

function source(begin: number, end: number, total = 3000000) {
  return new Response(new Uint8Array(end - begin), {
    status: 206,
    headers: { 'Content-Range': `bytes ${begin}-${end - 1}/${total}` },
  });
}

describe('Drive reader byte transport', () => {
  beforeEach(() => {
    state.currentUser = {
      uid: 'member',
      emailVerified: true,
      getIdToken: vi.fn(async () => 'verified-token'),
    };
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the site endpoint and bounded authenticated requests, assembling requested chunks', async () => {
    const fetcher = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe('/api/library/read?bookId=drive_test');
      const headers = new Headers(init.headers);
      expect(headers.get('Authorization')).toBe('Bearer verified-token');
      const range = /^bytes=(\d+)-(\d+)$/.exec(headers.get('Range')!)!;
      const begin = Number(range[1]);
      const end = Number(range[2]) + 1;
      expect(end - begin).toBeLessThanOrEqual(1048576);
      return source(begin, end);
    });
    vi.stubGlobal('fetch', fetcher);
    const failure = vi.fn();
    const transport = await createDrivePdfTransport(
      'drive_test',
      'member',
      new AbortController(),
      failure,
    );
    expect(transport.initialData?.length).toBe(262144);
    transport.requestDataRange(65536, 1200000);
    await vi.waitFor(() => expect(transport.onDataRange).toHaveBeenCalledOnce());
    expect(transport.onDataRange).toHaveBeenCalledWith(65536, expect.any(Uint8Array));
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(failure).not.toHaveBeenCalled();
    transport.abort();
  });

  it.each([
    null,
    { uid: 'other', emailVerified: true, getIdToken: async () => 'token' },
    { uid: 'member', emailVerified: false, getIdToken: async () => 'token' },
  ])('does not read after sign-out, account changes or lost verification', async (user) => {
    const fetcher = vi.fn(async () => source(0, 262144));
    vi.stubGlobal('fetch', fetcher);
    const failure = vi.fn();
    const transport = await createDrivePdfTransport(
      'drive_test',
      'member',
      new AbortController(),
      failure,
    );
    state.currentUser = user;
    transport.requestDataRange(65536, 131072);
    await vi.waitFor(() => expect(failure).toHaveBeenCalledOnce());
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(transport.onDataRange).not.toHaveBeenCalled();
  });

  it('reports access denial without handing error documents to PDF.js', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({}, { status: 403 })),
    );
    await expect(
      createDrivePdfTransport('drive_test', 'member', new AbortController(), vi.fn()),
    ).rejects.toThrow('socios activos y administradores');
  });

  it('fails on changed file lengths instead of mixing different document versions', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(source(0, 262144))
      .mockResolvedValueOnce(source(65536, 131072, 4000000));
    vi.stubGlobal('fetch', fetcher);
    const failure = vi.fn();
    const transport = await createDrivePdfTransport(
      'drive_test',
      'member',
      new AbortController(),
      failure,
    );
    transport.requestDataRange(65536, 131072);
    await vi.waitFor(() => expect(failure).toHaveBeenCalledOnce());
    expect(transport.onDataRange).not.toHaveBeenCalled();
  });
});
