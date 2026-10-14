import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { beforeAll, afterAll, it } from 'vitest';
let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: `demo-table-description-${Date.now()}`, firestore: { host: '127.0.0.1', port: Number(process.env.FIRESTORE_TEST_PORT ?? 8080), rules: readFileSync('firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'accounts', 'admin'), { role: 'admin' });
  });
});
afterAll(async () => { await env.clearFirestore(); await env.cleanup(); });
const table = { title: 'Historia', system: 'RPG', gameMasterName: 'Mestre', weekday: 1, startsAt: '20:00', timeZone: 'America/Argentina/Cordoba', capacity: 4, beginnerFriendly: true, status: 'open' };
it('allows bounded descriptions for admins and denies malformed or unauthorized writes', async () => {
  const admin = env.authenticatedContext('admin', { email_verified: true }).firestore();
  await assertSucceeds(setDoc(doc(admin, 'weeklyTables', 'valid'), { ...table, synopsis: 'Una historia.', safetyAgreements: 'Límites acordados antes de jugar.' }));
  await assertFails(setDoc(doc(admin, 'weeklyTables', 'oversized'), { ...table, synopsis: 'a'.repeat(1201) }));
  await assertFails(setDoc(doc(admin, 'weeklyTables', 'malformed'), { ...table, tone: 123 }));
  await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'weeklyTables', 'visitor'), table));
});
