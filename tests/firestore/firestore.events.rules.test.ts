import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, deleteDoc, where } from 'firebase/firestore';
import { afterAll, afterEach, beforeAll, describe, test } from 'vitest';

const PROJECT_ID = 'sierpes-del-sur-rules-test';

let testEnvironment: RulesTestEnvironment;

beforeAll(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: Number(process.env.FIRESTORE_TEST_PORT ?? 8280),
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });
});

afterEach(async () => {
  await testEnvironment.clearFirestore();
});

afterAll(async () => {
  await testEnvironment?.cleanup();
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
      timeZone: 'America/Argentina/Cordoba',
      summary: 'Un evento que todavía no es público.',
      startsAt: '2026-11-10T18:00',
      status: 'draft',
      isFlagship: false,
    });

    await setDoc(doc(db, 'tableReservations', 'reservation-pending'), {
      weeklyTableId: 'open-table',
      requester: {
        type: 'member',
        memberId: 'other-member',
      },
      status: 'pending',
      createdAt: '2026-10-01T12:00:00.000Z',
    });

    await setDoc(doc(db, 'tableReservations', 'reservation-arthur'), {
      weeklyTableId: 'open-table',
      requester: {
        type: 'member',
        memberId: 'arthur-member',
      },
      status: 'confirmed',
      createdAt: '2026-10-01T13:00:00.000Z',
    });

    await setDoc(doc(db, 'weeklyTables', 'open-table'), {
      title: 'La llamada de Cthulhu',
      system: 'Call of Cthulhu',
      gameMasterName: 'Keeper de prueba',
      weekday: 3,
      startsAt: '20:00',
      timeZone: 'America/Argentina/Cordoba',
      locationName: 'Sierpes del Sur',
      capacity: 6,
      beginnerFriendly: true,
      status: 'open',
    });

    await setDoc(doc(db, 'weeklyTables', 'paused-table'), {
      title: 'Mesa pausada',
      system: 'Pathfinder',
      gameMasterName: 'GM de prueba',
      weekday: 6,
      startsAt: '19:30',
      timeZone: 'America/Argentina/Cordoba',
      capacity: 6,
      beginnerFriendly: true,
      status: 'paused',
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


  test('an admin can update an existing event', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(
      updateDoc(doc(db, 'events', 'draft-event'), {
        title: 'Evento actualizado',
        summary: 'Información revisada.',
      }),
    );
  });

  test('an admin can publish an existing event', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(
      updateDoc(doc(db, 'events', 'draft-event'), {
        status: 'published',
      }),
    );
  });

  test('an admin cannot change an event slug', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      updateDoc(doc(db, 'events', 'draft-event'), {
        slug: 'otro-identificador',
      }),
    );
  });

  test('an admin cannot invalidate required event fields', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      updateDoc(doc(db, 'events', 'draft-event'), {
        title: '',
      }),
    );
  });

  test('a regular member cannot update an event', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(
      updateDoc(doc(db, 'events', 'draft-event'), {
        title: 'Modificación no autorizada',
      }),
    );
  });

  test('an admin cannot delete an event', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(deleteDoc(doc(db, 'events', 'draft-event')));
  });

  test('an admin can list table reservations', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDocs(collection(db, 'tableReservations')));
  });

  test('a member can query only their own table reservations', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    const ownReservations = query(
      collection(db, 'tableReservations'),
      where('requester.memberId', '==', 'other-member'),
    );

    await assertSucceeds(getDocs(ownReservations));
  });

  test('a member cannot query another member table reservations', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    const otherReservations = query(
      collection(db, 'tableReservations'),
      where('requester.memberId', '==', 'arthur-member'),
    );

    await assertFails(getDocs(otherReservations));
  });

  test('a member cannot list all table reservations', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(getDocs(collection(db, 'tableReservations')));
  });

  test('an unauthenticated visitor cannot read a table reservation', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, 'tableReservations', 'reservation-pending')));
  });

  test('an admin cannot write table reservations directly', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(
        doc(db, 'tableReservations', 'reservation-pending'),
        {
          status: 'confirmed',
        },
        { merge: true },
      ),
    );
  });

  test('a regular member cannot create table reservations directly', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'tableReservations', 'client-created-reservation'), {
        weeklyTableId: 'open-table',
        requester: {
          type: 'member',
          memberId: 'other-member',
        },
        status: 'pending',
        createdAt: '2026-10-01T12:00:00.000Z',
      }),
    );
  });

  test('an unauthenticated visitor can read an open weekly table', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(db, 'weeklyTables', 'open-table')));
  });

  test('an unauthenticated visitor cannot read a paused weekly table', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, 'weeklyTables', 'paused-table')));
  });

  test('a public query can list visible weekly tables when filtered by status', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();
    const visibleTables = query(collection(db, 'weeklyTables'), where('status', '==', 'open'));

    await assertSucceeds(getDocs(visibleTables));
  });

  test('an unauthenticated visitor cannot list weekly tables without a status filter', async () => {
    await seedData();
    const db = testEnvironment.unauthenticatedContext().firestore();

    await assertFails(getDocs(collection(db, 'weeklyTables')));
  });

  test('an admin can list all weekly tables', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(getDocs(collection(db, 'weeklyTables')));
  });

  test('an admin can create a valid weekly table', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertSucceeds(
      setDoc(doc(db, 'weeklyTables', 'new-table'), {
        title: 'Nueva mesa',
        system: 'Call of Cthulhu',
        gameMasterName: 'Keeper',
        weekday: 4,
        startsAt: '20:30',
        timeZone: 'America/Argentina/Cordoba',
        locationName: 'Sierpes del Sur',
        capacity: 6,
        beginnerFriendly: true,
        status: 'open',
      }),
    );
  });

  test('an admin cannot set confirmedCount when creating a weekly table', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'weeklyTables', 'client-controlled-confirmed-count'), {
        title: 'Mesa con contador manipulado',
        system: 'Call of Cthulhu',
        gameMasterName: 'Keeper',
        weekday: 4,
        startsAt: '20:30',
        timeZone: 'America/Argentina/Cordoba',
        capacity: 6,
        confirmedCount: 5,
        beginnerFriendly: true,
        status: 'open',
      }),
    );
  });

  test('a regular member cannot create a weekly table', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('other-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'weeklyTables', 'member-table'), {
        title: 'Mesa no autorizada',
        system: 'Pathfinder',
        gameMasterName: 'GM',
        weekday: 2,
        startsAt: '20:00',
        timeZone: 'America/Argentina/Cordoba',
        capacity: 6,
        beginnerFriendly: true,
        status: 'open',
      }),
    );
  });

  test('an admin cannot create a weekly table with invalid capacity', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'weeklyTables', 'invalid-capacity-table'), {
        title: 'Mesa inválida',
        system: 'Pathfinder',
        gameMasterName: 'GM',
        weekday: 2,
        startsAt: '20:00',
        timeZone: 'America/Argentina/Cordoba',
        capacity: 0,
        beginnerFriendly: true,
        status: 'open',
      }),
    );
  });

  test('an admin cannot create a weekly table with an invalid weekday', async () => {
    await seedData();
    const db = testEnvironment
      .authenticatedContext('arthur-uid', { email_verified: true })
      .firestore();

    for (const weekday of [0, 8]) {
      await assertFails(
        setDoc(doc(db, 'weeklyTables', `invalid-weekday-table-${weekday}`), {
          title: 'Mesa inválida',
          system: 'Pathfinder',
          gameMasterName: 'GM',
          weekday,
          startsAt: '20:00',
          timeZone: 'America/Argentina/Cordoba',
          capacity: 6,
          beginnerFriendly: true,
          status: 'open',
        }),
      );
    }
  });
});
