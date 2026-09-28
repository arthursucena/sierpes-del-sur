import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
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

    await setDoc(doc(db, 'events', 'published-event'), {
      title: 'Evento publicado',
      slug: 'evento-publicado',
      summary: 'Un evento visible para todo el mundo.',
      startsAt: '2026-10-10T18:00',
      status: 'published',
      isFlagship: false,
    });

    await setDoc(doc(db, 'events', 'draft-event'), {
      title: 'Evento borrador',
      slug: 'evento-borrador',
      summary: 'Un evento que todavía no es público.',
      startsAt: '2026-11-10T18:00',
      status: 'draft',
      isFlagship: false,
    });
  });
}

describe('Firestore security rules', () => {
  test('an authenticated user can read their own account', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDoc(doc(db, 'accounts', 'arthur-uid')));
  });

  test('an authenticated user cannot read another account', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(getDoc(doc(db, 'accounts', 'other-uid')));
  });

  test('an unauthenticated user cannot read an account', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, 'accounts', 'arthur-uid')));
  });

  test('an authenticated user with an unverified email cannot read their account', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: false })
      .firestore();

    await assertFails(getDoc(doc(db, 'accounts', 'arthur-uid')));
  });

  test('an authenticated user with an unverified email cannot read their member record', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: false })
      .firestore();

    await assertFails(getDoc(doc(db, 'members', 'arthur-member')));
  });

  test('a member can read their own member record', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDoc(doc(db, 'members', 'arthur-member')));
  });

  test('a regular member cannot read another member record', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(getDoc(doc(db, 'members', 'arthur-member')));
  });

  test('an admin can list member records', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDocs(collection(db, 'members')));
  });

  test('a regular member cannot list member records', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(getDocs(collection(db, 'members')));
  });

  test('an admin can create a valid member record', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(db, 'members', 'new-member'), {
        displayName: 'New Member',
        email: 'new@example.com',
        status: 'active',
        joinedAt: '2026-09-28',
      }),
    );
  });

  test('a regular member cannot create a member record', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'members', 'new-member'), {
        displayName: 'New Member',
        email: 'new@example.com',
        status: 'active',
        joinedAt: '2026-09-28',
      }),
    );
  });

  test('an admin cannot create a member with unexpected fields', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'members', 'invalid-member'), {
        displayName: 'Invalid Member',
        email: 'invalid@example.com',
        status: 'active',
        joinedAt: '2026-09-28',
        role: 'admin',
      }),
    );
  });

  test('an admin cannot create a member with an invalid status', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'members', 'invalid-status-member'), {
        displayName: 'Invalid Member',
        email: 'invalid@example.com',
        status: 'banned',
        joinedAt: '2026-09-28',
      }),
    );
  });

  test('a client cannot promote their account to admin', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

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
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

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

  test('an unauthenticated visitor can read a published event', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(db, 'events', 'published-event')));
  });

  test('an unauthenticated visitor cannot read a draft event', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, 'events', 'draft-event')));
  });

  test('a public query can list published events when filtered by status', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();
    const publishedEvents = query(collection(db, 'events'), where('status', '==', 'published'));

    await assertSucceeds(getDocs(publishedEvents));
  });

  test('an unauthenticated visitor cannot list events without a published filter', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDocs(collection(db, 'events')));
  });

  test('an admin can read draft events', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDoc(doc(db, 'events', 'draft-event')));
  });

  test('an admin can list all events', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDocs(collection(db, 'events')));
  });

  test('an admin can create a valid event', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(db, 'events', 'new-event'), {
        title: 'Nuevo evento',
        slug: 'nuevo-evento',
        summary: 'Descripción breve del evento.',
        startsAt: '2026-12-05T18:00',
        timeZone: 'America/Argentina/Cordoba',
        locationName: 'Sierpes del Sur',
        status: 'draft',
        isFlagship: false,
      }),
    );
  });

  test('an admin cannot create an event without a time zone', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'events', 'event-without-time-zone'), {
        title: 'Evento sin zona horaria',
        slug: 'evento-sin-zona-horaria',
        summary: 'Debe ser rechazado por el contrato de eventos.',
        startsAt: '2026-12-05T18:00',
        status: 'draft',
        isFlagship: false,
      }),
    );
  });

  test('a regular member cannot create an event', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'events', 'member-event'), {
        title: 'Evento no autorizado',
        slug: 'evento-no-autorizado',
        summary: 'No debería poder crearse.',
        startsAt: '2026-12-05T18:00',
        timeZone: 'America/Argentina/Cordoba',
        status: 'draft',
        isFlagship: false,
      }),
    );
  });
});
