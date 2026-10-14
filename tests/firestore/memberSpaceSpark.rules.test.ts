import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { beforeAll, afterAll, describe, it } from 'vitest';
let env: RulesTestEnvironment;
const visibility = {
  profile: 'members',
  email: 'private',
  memberStatus: 'private',
  joinedAt: 'private',
  activity: 'private',
  eventParticipations: 'private',
  weeklyTableAttendances: 'private',
};
const profile = {
  publicName: 'Jugador',
  bio: 'Una biografía.',
  favoriteSystems: ['Cthulhu'],
  visibility,
};
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: `demo-member-spark-${Date.now()}`,
    firestore: { host: '127.0.0.1', port: Number(process.env.FIRESTORE_TEST_PORT ?? 8080), rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const [uid, role, memberId] of [
      ['owner', 'member', 'one'],
      ['other', 'member', 'two'],
      ['admin', 'admin', 'three'],
      ['visitor', 'visitor', 'one'],
    ]) {
      await setDoc(doc(db, 'accounts', uid), { role, memberId });
      await setDoc(doc(db, 'members', memberId), {
        displayName: memberId,
        email: `${memberId}@example.invalid`,
        status: 'active',
        joinedAt: '2026-10-13',
      });
    }
    await setDoc(doc(db, 'memberProfiles', 'two'), profile);
    await setDoc(doc(db, 'memberActivityEvents', 'one-event'), { memberId: 'one' });
    await setDoc(doc(db, 'memberActivityEvents', 'two-event'), { memberId: 'two' });
  });
});
afterAll(async () => {
  await env?.clearFirestore();
  await env?.cleanup();
});
const db = (uid: string, verified = true) =>
  env.authenticatedContext(uid, { email_verified: verified }).firestore();
describe('Spark member space permissions', () => {
  it('allows the owner to create, edit and read only their profile', async () => {
    await assertSucceeds(setDoc(doc(db('owner'), 'memberProfiles', 'one'), profile));
    await assertSucceeds(
      updateDoc(doc(db('owner'), 'memberProfiles', 'one'), { bio: 'Actualizada' }),
    );
    await assertSucceeds(getDoc(doc(db('owner'), 'memberProfiles', 'one')));
    await assertFails(getDoc(doc(db('other'), 'memberProfiles', 'one')));
    await assertFails(getDocs(collection(db('owner'), 'memberProfiles')));
  });
  it('allows admin reading but prevents editing someone else’s profile', async () => {
    await assertSucceeds(getDoc(doc(db('admin'), 'memberProfiles', 'two')));
    await assertFails(setDoc(doc(db('admin'), 'memberProfiles', 'two'), profile));
  });
  it('rejects anonymous, unverified, visitor and account escalation', async () => {
    await assertFails(
      getDoc(doc(env.unauthenticatedContext().firestore(), 'memberProfiles', 'one')),
    );
    await assertFails(setDoc(doc(db('owner', false), 'memberProfiles', 'one'), profile));
    await assertFails(setDoc(doc(db('visitor'), 'memberProfiles', 'one'), profile));
    await assertFails(updateDoc(doc(db('owner'), 'accounts', 'owner'), { role: 'admin' }));
  });
  it('rejects oversized fields, malformed lists and extra institutional fields', async () => {
    for (const invalid of [
      { ...profile, publicName: 'x'.repeat(81) },
      { ...profile, bio: 'x'.repeat(1001) },
      { ...profile, favoriteSystems: [123] },
      { ...profile, favoriteSystems: ['a', 'a'] },
      { ...profile, favoriteSystems: Array.from({ length: 21 }, (_, i) => String(i)) },
      { ...profile, role: 'admin' },
      { ...profile, visibility: { ...visibility, email: 'public' } },
    ]) {
      await assertFails(setDoc(doc(db('owner'), 'memberProfiles', 'one'), invalid));
    }
  });
  it('restricts institutional facts to owner queries or admin and forbids client writes', async () => {
    await assertSucceeds(
      getDocs(
        query(collection(db('owner'), 'memberActivityEvents'), where('memberId', '==', 'one')),
      ),
    );
    await assertFails(getDocs(collection(db('owner'), 'memberActivityEvents')));
    await assertFails(getDoc(doc(db('other'), 'memberActivityEvents', 'one-event')));
    await assertSucceeds(getDoc(doc(db('admin'), 'memberActivityEvents', 'one-event')));
    await assertFails(
      setDoc(doc(db('owner'), 'memberActivityEvents', 'forged'), { memberId: 'one' }),
    );
    await assertFails(
      updateDoc(doc(db('owner'), 'members', 'one'), { status: 'active', joinedAt: '2000-01-01' }),
    );
  });
});
