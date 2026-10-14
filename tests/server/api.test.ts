import { describe, expect, it, vi } from 'vitest';
import { HttpsError } from '../../functions/src/transport/httpsError.js';
import { createApiHandler } from '../../server/api/handler';
import { AuthenticationError } from '../../server/auth/requireAuth';

const identity = { uid: 'verified-user', email: 'member@example.test', emailVerified: true as const };
const auth = vi.fn(async () => identity);
function request(body: unknown = { data: { weeklyTableId: 'table-1' } }, headers: Record<string, string> = {}) {
  return new Request('https://club.example/api/rpc/requestTableReservation', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  });
}

describe('Vercel HTTP boundary', () => {
  it('uses verified identity and preserves the response contract', async () => {
    const operation = vi.fn(async () => ({ status: 'pending' }));
    const response = await createApiHandler({ requestTableReservation: operation }, auth)(request({ data: { uid: 'forged' } }));
    expect(response.status).toBe(200);
    expect(operation).toHaveBeenCalledWith({ uid: 'forged' }, identity);
    expect(await response.json()).toEqual({ data: { status: 'pending' } });
    expect(response.headers.get('cache-control')).toContain('no-store');
  });
  it('rejects methods without authentication or service access', async () => {
    const authenticate = vi.fn();
    const response = await createApiHandler({}, authenticate)(new Request('https://club.example/api/rpc/request', { method: 'GET' }));
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
    expect(authenticate).not.toHaveBeenCalled();
  });
  it('does not dispatch unknown or inherited operation names', async () => {
    for (const name of ['unknown', '__proto__', 'constructor', 'toString']) {
      const response = await createApiHandler({}, auth)(new Request(`https://club.example/api/rpc/${name}`, { method: 'POST' }));
      expect(response.status).toBe(404);
    }
  });
  it.each([401, 403, 503])('preserves authentication status %s', async status => {
    const operation = vi.fn();
    const response = await createApiHandler({ requestTableReservation: operation }, async () => { throw new AuthenticationError(status, 'Authentication failed'); })(request());
    expect(response.status).toBe(status);
    expect(operation).not.toHaveBeenCalled();
  });
  it.each([
    ['invalid-argument', 400], ['permission-denied', 403], ['not-found', 404],
    ['failed-precondition', 409], ['already-exists', 409], ['resource-exhausted', 429], ['internal', 500],
  ] as const)('maps domain code %s to HTTP %s', async (code, status) => {
    const response = await createApiHandler({ requestTableReservation: async () => { throw new HttpsError(code, 'Domain message'); } }, auth)(request());
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: { code, message: 'Domain message' } });
  });
  it.each([[], 5, null, {}, { data: [] }, { data: {}, auth: { uid: 'fake' } }, { data: { weeklyTableId: '../admin' } }])('rejects malformed envelopes and document paths: %j', async body => {
    const operation = vi.fn();
    expect((await createApiHandler({ requestTableReservation: operation }, auth)(request(body))).status).toBe(400);
    expect(operation).not.toHaveBeenCalled();
  });
  it('rejects malformed JSON and unsupported media types', async () => {
    const handle = createApiHandler({ requestTableReservation: vi.fn() }, auth);
    expect((await handle(new Request('https://club.example/api/rpc/requestTableReservation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }))).status).toBe(400);
    expect((await handle(request({}, { 'Content-Type': 'text/plain' }))).status).toBe(415);
  });
  it('bounds streamed body bytes without relying on Content-Length', async () => {
    const operation = vi.fn();
    const handle = createApiHandler({ requestTableReservation: operation }, auth);
    expect((await handle(request({ data: { value: 'é'.repeat(70000) } }))).status).toBe(413);
    expect(operation).not.toHaveBeenCalled();
  });
  it('rejects cross-origin requests', async () => {
    const operation = vi.fn();
    const response = await createApiHandler({ requestTableReservation: operation }, auth)(request({}, { Origin: 'https://other.example' }));
    expect(response.status).toBe(403);
    expect(operation).not.toHaveBeenCalled();
  });
  it('keeps the previous reservation endpoint contract', async () => {
    const operation = vi.fn(async () => ({ reservationId: 'reservation-1', status: 'pending', created: true }));
    const response = await createApiHandler({ requestTableReservation: operation }, auth)(request({ weeklyTableId: 'table-1' }), 'requestTableReservation');
    expect(await response.json()).toEqual({ reservationId: 'reservation-1', status: 'pending', created: true });
  });
  it.each(['uploadMyAvatar', 'getMemberAvatar', 'attachLibraryPdf'])('keeps Storage operation %s unavailable on Spark', async name => {
    const response = await createApiHandler({}, auth)(new Request(`https://club.example/api/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"data":{}}' }));
    expect(response.status).toBe(503);
  });
  it('hides internal exception details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await createApiHandler({ requestTableReservation: async () => { throw new Error('secret credentials'); } }, auth)(request());
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('secret');
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret');
    log.mockRestore();
  });
  it('dispatches an explicitly rewritten Vercel function route', async () => {
    const operation = vi.fn(async () => ({created: true}));
    const response = await createApiHandler({requestTableReservation: operation}, auth)(new Request('https://club.example/api/rpc/[operation]?operation=requestTableReservation', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"data":{"weeklyTableId":"table-1"}}'}));
    expect(response.status).toBe(200);
    expect(operation).toHaveBeenCalledWith({weeklyTableId: 'table-1'}, identity);
  });

  it('dispatches an encoded Vercel function route', async () => {
    const operation = vi.fn(async () => ({ created: true }));
    const handle = createApiHandler({ requestTableReservation: operation }, auth);

    const response = await handle(new Request(
      'https://club.example/api/rpc/%5Boperation%5D?operation=requestTableReservation',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { weeklyTableId: 'table-1' } }),
      },
    ));

    expect(response.status).toBe(200);
    expect(operation).toHaveBeenCalledWith(
      { weeklyTableId: 'table-1' },
      identity,
    );
  });

  it('ignores a caller query override when the original operation path is present', async () => {
    const response = await createApiHandler({requestTableReservation: vi.fn(async () => ({}))}, auth)(new Request('https://club.example/api/rpc/unknown?operation=requestTableReservation', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"data":{}}'}));
    expect(response.status).toBe(404);
  });

});
