import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { afterAll, afterEach, beforeAll, describe, test } from 'vitest';

const PROJECT_ID = 'sierpes-del-sur';

let testEnvironment: RulesTestEnvironment;

beforeAll(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });
});

afterEach(async () => {
  await testEnvironment.clearFirestore();
});

afterAll(async () => {
  await testEnvironment.cleanup();
});

async function seedData() {
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'accounts', 'arthur-uid'), {
      email: 'arthur@example.com',
      role: 'admin',
      memberId: 'arthur-member',
    });

    await setDoc(doc(db, 'accounts', 'other-uid'), {
      email: 'other@example.com',
      role: 'member',
      memberId: 'other-member',
    });

    await setDoc(doc(db, 'members', 'arthur-member'), {
      displayName: 'Arthur',
      email: 'arthur@example.com',
      status: 'active',
      joinedAt: '2026-09-27',
    });

    await setDoc(doc(db, 'members', 'other-member'), {
      displayName: 'Other Member',
      email: 'other@example.com',
      status: 'active',
      joinedAt: '2026-09-27',
    });
  });
}

describe('Firestore security rules', () => {
  test('an authenticated user can read their own account', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('arthur-uid').firestore();

    await assertSucceeds(getDoc(doc(db, 'accounts', 'arthur-uid')));
  });

  test('an authenticated user cannot read another account', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('arthur-uid').firestore();

    await assertFails(getDoc(doc(db, 'accounts', 'other-uid')));
  });

  test('an unauthenticated user cannot read an account', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, 'accounts', 'arthur-uid')));
  });

  test('a member can read their own member record', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('arthur-uid').firestore();

    await assertSucceeds(getDoc(doc(db, 'members', 'arthur-member')));
  });

  test('a regular member cannot read another member record', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('other-uid').firestore();

    await assertFails(getDoc(doc(db, 'members', 'arthur-member')));
  });

  test('an admin can list member records', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('arthur-uid').firestore();

    await assertSucceeds(getDocs(collection(db, 'members')));
  });

  test('a regular member cannot list member records', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('other-uid').firestore();

    await assertFails(getDocs(collection(db, 'members')));
  });

  test('a client cannot promote their account to admin', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('other-uid').firestore();

    await assertFails(
      setDoc(
        doc(db, 'accounts', 'other-uid'),
        {
          email: 'other@example.com',
          role: 'admin',
          memberId: 'other-member',
        },
        { merge: true },
      ),
    );
  });

  test('a client cannot write member records', async () => {
    await seedData();
    const db = testEnvironment.authenticatedContext('arthur-uid').firestore();

    await assertFails(
      setDoc(
        doc(db, 'members', 'arthur-member'),
        {
          displayName: 'Changed',
        },
        { merge: true },
      ),
    );
  });
});
