import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';

const projectId = 'sierpes-library-rules-test';
let environment: RulesTestEnvironment;

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: Number(process.env.FIRESTORE_TEST_PORT ?? 8080),
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });
});

afterAll(async () => {
  await environment?.cleanup();
});

beforeEach(async () => {
  await environment.clearFirestore();

  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'libraryBooks', 'published-book'), {
      title: 'Manual público',
      published: true,
      access: 'catalog',
    });

    await setDoc(doc(db, 'libraryBooks', 'draft-book'), {
      title: 'Borrador privado',
      published: false,
      access: 'catalog',
    });
  });
});

describe('Public library catalog rules', () => {
  it('allows anonymous visitors to read published books', async () => {
    const db = environment.unauthenticatedContext().firestore();

    await assertSucceeds(getDoc(doc(db, 'libraryBooks', 'published-book')));
  });

  it('denies anonymous visitors access to unpublished books', async () => {
    const db = environment.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, 'libraryBooks', 'draft-book')));
  });

  it('allows queries restricted to published books', async () => {
    const db = environment.unauthenticatedContext().firestore();

    const publishedQuery = query(
      collection(db, 'libraryBooks'),
      where('published', '==', true),
    );

    const snapshot = await assertSucceeds(getDocs(publishedQuery));

    expect(snapshot.docs.map((item) => item.id)).toEqual(['published-book']);
  });

  it('denies unrestricted catalog queries', async () => {
    const db = environment.unauthenticatedContext().firestore();

    await assertFails(getDocs(collection(db, 'libraryBooks')));
  });

  it('denies anonymous creation of books', async () => {
    const db = environment.unauthenticatedContext().firestore();

    await assertFails(
      setDoc(doc(db, 'libraryBooks', 'unauthorized-book'), {
        title: 'Libro no autorizado',
        published: true,
      }),
    );
  });

  it('denies anonymous updates to published books', async () => {
    const db = environment.unauthenticatedContext().firestore();

    await assertFails(
      updateDoc(doc(db, 'libraryBooks', 'published-book'), {
        title: 'Título modificado',
      }),
    );
  });
});
