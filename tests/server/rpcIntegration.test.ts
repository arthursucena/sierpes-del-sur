import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApiHandler } from '../../server/api/handler';
import { operations } from '../../server/api/operations';
import { getAdminFirestore } from '../../server/firebase/admin';

const projectId = 'demo-vercel-rpc-integration';
const host = process.env.FIRESTORE_EMULATOR_HOST;
const identity = (uid: string) => ({ uid, email: `${uid}@example.test`, emailVerified: true as const });
const caller = (uid: string) => createApiHandler(operations, async () => identity(uid));
const request = (name: string, data: unknown) => new Request(`https://club.example/api/rpc/${name}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }),
});
async function clear() {
  if (host !== '127.0.0.1:18380') throw new Error('Dedicated migration emulator required');
  const response = await fetch(`http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
  if (!response.ok) throw new Error('Could not clear isolated test project');
}

describe.skipIf(host !== '127.0.0.1:18380')('HTTP operations with real Firestore transactions', () => {
  beforeAll(() => { process.env.FIREBASE_PROJECT_ID = projectId; });
  beforeEach(async () => {
    await clear();
    const db = getAdminFirestore();
    await Promise.all([
      db.collection('accounts').doc('member').set({ role: 'member', memberId: 'member-1' }),
      db.collection('accounts').doc('other').set({ role: 'member', memberId: 'member-2' }),
      db.collection('accounts').doc('admin').set({ role: 'admin' }),
      db.collection('weeklyTables').doc('table-1').set({ title: 'Mesa de prueba', system: 'D&D', gameMasterName: 'GM', weekday: 5, startsAt: '21:00', timeZone: 'America/Argentina/Cordoba', capacity: 1, status: 'open' }),
    ]);
  });
  afterAll(async () => { await clear(); await getAdminFirestore().terminate(); });

  it('creates one reservation and one activity for duplicate HTTP requests', async () => {
    const handle = caller('member');
    const first = await handle(request('requestTableReservation', { weeklyTableId: 'table-1', memberId: 'forged' }));
    expect(first.status).toBe(200);
    const body = await first.json();
    expect(body.data).toEqual({ reservationId: 'table-1__member-1', status: 'pending', created: true });
    const second = await handle(request('requestTableReservation', { weeklyTableId: 'table-1' }));
    expect((await second.json()).data.created).toBe(false);
    expect((await getAdminFirestore().collection('memberActivityEvents').get()).size).toBe(1);
  });
  it('maps missing and closed tables through the actual operation errors', async () => {
    const handle = caller('member');
    expect((await handle(request('requestTableReservation', { weeklyTableId: 'missing' }))).status).toBe(404);
    await getAdminFirestore().collection('weeklyTables').doc('table-1').update({ status: 'closed' });
    expect((await handle(request('requestTableReservation', { weeklyTableId: 'table-1' }))).status).toBe(409);
  });
  it('rejects forged administrative authority without changing the reservation', async () => {
    const handle = caller('member');
    await handle(request('requestTableReservation', { weeklyTableId: 'table-1' }));
    const response = await handle(request('confirmTableReservation', { reservationId: 'table-1__member-1', adminUid: 'admin', role: 'admin' }));
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('permission-denied');
    expect((await getAdminFirestore().collection('tableReservations').doc('table-1__member-1').get()).get('status')).toBe('pending');
  });
  it('never confirms more seats than capacity under competing HTTP requests', async () => {
    await caller('member')(request('requestTableReservation', { weeklyTableId: 'table-1' }));
    await caller('other')(request('requestTableReservation', { weeklyTableId: 'table-1' }));
    const handle = caller('admin');
    const responses = await Promise.all(['member-1', 'member-2'].map(memberId => handle(request('confirmTableReservation', { reservationId: `table-1__${memberId}` }))));
    expect(responses.map(response => response.status).sort()).toEqual([200, 429]);
    expect((await getAdminFirestore().collection('weeklyTables').doc('table-1').get()).get('confirmedCount')).toBe(1);
  });
  it('lists only the caller reservations even if another identity is submitted', async () => {
    await caller('member')(request('requestTableReservation', { weeklyTableId: 'table-1' }));
    const response = await caller('other')(request('getMyTableReservations', { uid: 'member', memberId: 'member-1' }));
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual([]);
  });
});
