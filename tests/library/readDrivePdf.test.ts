import { describe, expect, it, vi } from 'vitest';
import { readDrivePdf } from '../../server/library/readDrivePdf';

const bookId = 'drive_1IvvILgS_t7uOzcza1dF4gESOyKkWBVP3';
const env = { VITE_FIREBASE_API_KEY: 'test-key', VITE_FIREBASE_PROJECT_ID: 'demo-library' };
const token = 'a'.repeat(200);
function request(
  options: { bookId?: string; token?: string | null; range?: string; method?: string } = {},
) {
  return new Request(`https://club.test/api/library/read?bookId=${options.bookId ?? bookId}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.token !== null ? { Authorization: `Bearer ${options.token ?? token}` } : {}),
      Range: options.range ?? 'bytes=0-7',
    },
  });
}

function upstream(
  options: {
    role?: string;
    active?: boolean;
    verified?: boolean;
    disabled?: boolean;
    authStatus?: number;
    sourceStatus?: number;
    range?: string;
    body?: string;
  } = {},
) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('accounts:lookup'))
      return Response.json(
        {
          users: [
            {
              localId: 'test-user',
              emailVerified: options.verified ?? true,
              disabled: options.disabled ?? false,
            },
          ],
        },
        { status: options.authStatus ?? 200 },
      );
    if (url.includes('/accounts/'))
      return Response.json({
        fields: {
          role: { stringValue: options.role ?? 'member' },
          memberId: { stringValue: 'test-member' },
        },
      });
    if (url.includes('/members/'))
      return Response.json({
        fields: {
          status: { stringValue: options.active === false ? 'inactive' : 'active' },
        },
      });
    expect(url).toBe(
      'https://drive.usercontent.google.com/download?id=1IvvILgS_t7uOzcza1dF4gESOyKkWBVP3&export=download&confirm=t',
    );
    expect(new Headers(init?.headers).has('authorization')).toBe(false);
    return new Response(options.body ?? '%PDF-1.7', {
      status: options.sourceStatus ?? 206,
      headers: { 'Content-Range': options.range ?? 'bytes 0-7/100' },
    });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

describe('member-only Drive PDF endpoint', () => {
  it.each(['member', 'admin'])(
    'serves bounded bytes to %s without exposing upstream links',
    async (role) => {
      const fetcher = upstream({ role });
      const result = await readDrivePdf(request(), fetcher, env);
      expect(result.status).toBe(206);
      expect(result.headers.get('Content-Type')).toBe('application/pdf');
      expect(result.headers.get('Content-Range')).toBe('bytes 0-7/100');
      expect(result.headers.get('Cache-Control')).toBe('private, no-store');
      expect(result.headers.has('location')).toBe(false);
      expect(await result.text()).toBe('%PDF-1.7');
      expect(fetcher.mock.calls.length).toBe(role === 'admin' ? 3 : 4);
    },
  );

  it.each([
    { token: null, expected: 401 },
    { range: 'bytes=0-1048576', expected: 416 },
    { range: 'bytes=0-', expected: 416 },
    { range: 'bytes=9-1', expected: 416 },
    { range: 'bytes=9007199254740992-9007199254740999', expected: 416 },
    { bookId: 'drive_not-in-catalog', expected: 404 },
    { bookId: 'https://attacker.test/file.pdf', expected: 404 },
    { method: 'POST', expected: 405 },
  ])('rejects invalid requests before contacting Drive: %j', async ({ expected, ...options }) => {
    const fetcher = upstream();
    expect((await readDrivePdf(request(options), fetcher, env)).status).toBe(expected);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    { role: 'visitor', expected: 403 },
    { active: false, expected: 403 },
    { verified: false, expected: 401 },
    { disabled: true, expected: 401 },
    { authStatus: 400, expected: 401 },
  ])(
    'denies unauthorized identities without fetching a PDF: %j',
    async ({ expected, ...options }) => {
      const fetcher = upstream(options);
      expect((await readDrivePdf(request(), fetcher, env)).status).toBe(expected);
      expect(fetcher.mock.calls.some(([url]) => String(url).includes('usercontent'))).toBe(false);
    },
  );

  it.each([
    { sourceStatus: 200 },
    { range: 'bytes 1-8/100' },
    { body: '<html>!!' },
    { body: '%PDF' },
    { body: '%PDF-1.7too-long' },
  ])('fails closed on unexpected Drive responses: %j', async (options) => {
    const result = await readDrivePdf(request(), upstream(options), env);
    expect(result.status).toBe(502);
    expect(result.headers.get('Content-Type')).toContain('application/json');
  });

  it('does not bypass Firestore rules when account reads are denied', async () => {
    const fetcher = upstream();
    fetcher.mockImplementationOnce(async () =>
      Response.json({ users: [{ localId: 'test-user', emailVerified: true }] }),
    );
    fetcher.mockImplementationOnce(async () => new Response(null, { status: 403 }));
    expect((await readDrivePdf(request(), fetcher, env)).status).toBe(403);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
