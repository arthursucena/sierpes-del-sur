import { beforeEach, describe, expect, it, vi } from 'vitest';
const { firebaseAuth } = vi.hoisted(() => ({ firebaseAuth: { currentUser: null as null | { getIdToken: () => Promise<string> } } }));
vi.mock('../../src/services/firebase/auth', () => ({ firebaseAuth }));
import { httpsCallable } from '../../src/services/firebase/callable';
beforeEach(() => { vi.unstubAllGlobals(); firebaseAuth.currentUser = { getIdToken: async () => 'verified-token' }; });
describe('API client compatibility', () => {
  it('sends a same-origin authenticated request and retains .data', async () => {
    const fetcher = vi.fn(async () => Response.json({ data: { created: true } }));
    vi.stubGlobal('fetch', fetcher);
    await expect(httpsCallable({}, 'requestTableReservation')({ weeklyTableId: 'table-1' })).resolves.toEqual({ data: { created: true } });
    expect(fetcher).toHaveBeenCalledWith('/api/rpc/requestTableReservation', expect.objectContaining({ body: '{"data":{"weeklyTableId":"table-1"}}', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer verified-token' } }));
  });
  it('retains Firebase-style error codes for existing UI parsers', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: { code: 'permission-denied', message: 'Forbidden' } }, { status: 403 })));
    await expect(httpsCallable({}, 'admin')()).rejects.toMatchObject({ code: 'functions/permission-denied', message: 'Forbidden' });
  });
  it('does not send requests without authentication', async () => {
    firebaseAuth.currentUser = null;
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    await expect(httpsCallable({}, 'operation')()).rejects.toMatchObject({ code: 'functions/unauthenticated' });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('handles a proxy HTML error as temporary unavailability', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Error</html>', { status: 502 })));
    await expect(httpsCallable({}, 'operation')()).rejects.toMatchObject({ code: 'functions/unavailable' });
  });
});
