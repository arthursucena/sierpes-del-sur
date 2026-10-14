import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, type Firestore } from 'firebase/firestore';
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({
  db: null as Firestore | null,
  auth: {
    currentUser: { uid: 'owner', emailVerified: true } as {
      uid: string;
      emailVerified: boolean;
    } | null,
  },
}));
vi.mock('../../src/services/firebase/firestore', () => ({
  get firestore() {
    return state.db;
  },
}));
vi.mock('../../src/services/firebase/auth', () => ({ firebaseAuth: state.auth }));
let env: RulesTestEnvironment;
let repository: typeof import('../../src/features/members/services/memberDataRepository');
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: `demo-member-repository-${Date.now()}`,
    firestore: { host: '127.0.0.1', port: Number(process.env.FIRESTORE_TEST_PORT ?? 8080), rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'accounts', 'owner'), {
      role: 'member',
      memberId: 'member-one',
    });
    await setDoc(doc(context.firestore(), 'members', 'member-one'), {
      displayName: 'Socio Demo',
      email: 'owner@example.invalid',
      status: 'active',
      joinedAt: '2026-10-13',
    });
  });
  state.db = env.authenticatedContext('owner', { email_verified: true }).firestore();
  repository = await import('../../src/features/members/services/memberDataRepository');
});
afterAll(async () => {
  await env?.clearFirestore();
  await env?.cleanup();
});
describe('member data repository without Functions', () => {
  it('loads default profile and a genuine empty legajo', async () => {
    const profile = await repository.readMyMemberProfile();
    expect(profile.memberId).toBe('member-one');
    expect(profile.profile.visibility.email).toBe('private');
    const legajo = await repository.readMemberLegajo();
    expect(legajo.displayName).toBe('Socio Demo');
    expect(legajo.weeklyTableReservations).toEqual([]);
    expect(legajo.weeklyTableAttendances).toEqual([]);
    expect(legajo.eventParticipations).toEqual([]);
  });
  it('saves and reads a normalized owner profile without a callable', async () => {
    const original = await repository.readMyMemberProfile();
    await repository.saveMyMemberProfile({
      ...original.profile,
      publicName: '  Nombre de prueba  ',
      bio: 'Biografía de prueba.',
      favoriteSystems: ['Cthulhu', 'Cthulhu'],
    });
    const saved = await repository.readMyMemberProfile();
    expect(saved.profile.publicName).toBe('Nombre de prueba');
    expect(saved.profile.favoriteSystems).toEqual(['Cthulhu']);
    expect(saved.profile.bio).toBe('Biografía de prueba.');
  });
  it('refuses admin-style target reads for a member and unverified reads', async () => {
    await expect(repository.readMemberLegajo('member-two')).rejects.toThrow(
      'MEMBER_IDENTITY_REQUIRED',
    );
    state.auth.currentUser = { uid: 'owner', emailVerified: false };
    await expect(repository.readMyMemberProfile()).rejects.toThrow('MEMBER_IDENTITY_REQUIRED');
  });
});
