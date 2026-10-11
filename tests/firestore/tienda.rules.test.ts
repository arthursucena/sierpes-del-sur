import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const projectId = 'sierpes-tienda-rules-test';

let environment: RulesTestEnvironment;

function product(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'remera-sierpes',
    name: 'Remera Sierpes',
    description: 'Remera oficial del club.',
    category: 'Indumentaria',
    imageUrls: ['https://example.com/remera.jpg'],
    status: 'published',
    featured: false,
    variants: [{
      id: 'unica',
      label: 'Única',
      priceARS: 15000,
      stock: 5,
      active: true,
    }],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

beforeAll(async () => {
  const port = Number(process.env.FIRESTORE_TEST_PORT);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('FIRESTORE_TEST_PORT inválido.');
  }

  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port,
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });
});

beforeEach(async () => {
  await environment.clearFirestore();

  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(doc(db, 'accounts', 'admin-uid'), {
      email: 'admin@example.com',
      role: 'admin',
    });

    await setDoc(doc(db, 'accounts', 'member-uid'), {
      email: 'member@example.com',
      role: 'member',
    });

    await setDoc(doc(db, 'merchProducts', 'published-product'), {
      ...product(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await setDoc(doc(db, 'merchProducts', 'draft-product'), {
      ...product({ status: 'draft' }),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });
});

afterAll(async () => {
  await environment?.cleanup();
});

function admin(verified = true) {
  return environment.authenticatedContext(
    'admin-uid',
    { email_verified: verified },
  ).firestore();
}

function member() {
  return environment.authenticatedContext(
    'member-uid',
    { email_verified: true },
  ).firestore();
}

function visitor() {
  return environment.unauthenticatedContext().firestore();
}

describe('Tienda - reglas de seguridad', () => {
  it('permite crear un producto válido al administrador', async () => {
    await assertSucceeds(
      setDoc(doc(admin(), 'merchProducts', 'new-product'), product()),
    );
  });

  it('rechaza al administrador sin correo verificado', async () => {
    await assertFails(
      setDoc(doc(admin(false), 'merchProducts', 'new-product'), product()),
    );
  });

  it('rechaza la creación por un socio', async () => {
    await assertFails(
      setDoc(doc(member(), 'merchProducts', 'new-product'), product()),
    );
  });

  it('rechaza la creación por un visitante', async () => {
    await assertFails(
      setDoc(doc(visitor(), 'merchProducts', 'new-product'), product()),
    );
  });

  it('permite leer productos publicados', async () => {
    await assertSucceeds(
      getDoc(doc(visitor(), 'merchProducts', 'published-product')),
    );
  });

  it('protege los borradores', async () => {
    await assertFails(
      getDoc(doc(visitor(), 'merchProducts', 'draft-product')),
    );
  });

  it('permite consultar solamente productos publicados', async () => {
    const db = visitor();

    const snapshot = await assertSucceeds(getDocs(query(
      collection(db, 'merchProducts'),
      where('status', '==', 'published'),
    )));

    expect(snapshot.docs.map((item) => item.id))
      .toEqual(['published-product']);
  });

  it('rechaza consultas públicas sin filtro', async () => {
    await assertFails(
      getDocs(collection(visitor(), 'merchProducts')),
    );
  });

  it('rechaza precios negativos', async () => {
    await assertFails(setDoc(
      doc(admin(), 'merchProducts', 'invalid-price'),
      product({
        variants: [{
          id: 'unica',
          label: 'Única',
          priceARS: -100,
          stock: 5,
          active: true,
        }],
      }),
    ));
  });

  it('rechaza stock negativo', async () => {
    await assertFails(setDoc(
      doc(admin(), 'merchProducts', 'invalid-stock'),
      product({
        variants: [{
          id: 'unica',
          label: 'Única',
          priceARS: 15000,
          stock: -1,
          active: true,
        }],
      }),
    ));
  });

  it('rechaza imágenes HTTP', async () => {
    await assertFails(setDoc(
      doc(admin(), 'merchProducts', 'invalid-image'),
      product({ imageUrls: ['http://example.com/image.jpg'] }),
    ));
  });

  it('rechaza actualizaciones sin marca temporal', async () => {
    await assertFails(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      { name: 'Nombre modificado' },
    ));
  });

  it('permite editar los datos públicos del producto', async () => {
    await assertSucceeds(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      {
        name: 'Remera oficial Sierpes',
        description: 'Nueva descripción.',
        category: 'Ropa',
        imageUrls: ['https://example.com/nueva.jpg'],
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza imágenes HTTP en actualizaciones', async () => {
    await assertFails(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      {
        imageUrls: ['http://example.com/insegura.jpg'],
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza nombres vacíos en actualizaciones', async () => {
    await assertFails(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      {
        name: '',
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza eliminaciones directas', async () => {
    await assertFails(deleteDoc(
      doc(admin(), 'merchProducts', 'published-product'),
    ));
  });

  it('permite al administrador actualizar precio y stock', async () => {
    await assertSucceeds(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      {
        variants: [{
          id: 'unica',
          label: 'Única',
          priceARS: 18000,
          stock: 8,
          active: true,
        }],
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('permite al administrador cambiar el estado', async () => {
    await assertSucceeds(updateDoc(
      doc(admin(), 'merchProducts', 'draft-product'),
      {
        status: 'published',
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza modificaciones de un socio', async () => {
    await assertFails(updateDoc(
      doc(member(), 'merchProducts', 'published-product'),
      {
        status: 'archived',
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza administradores sin correo verificado', async () => {
    await assertFails(updateDoc(
      doc(admin(false), 'merchProducts', 'published-product'),
      {
        status: 'archived',
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza precios negativos en actualizaciones', async () => {
    await assertFails(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      {
        variants: [{
          id: 'unica',
          label: 'Única',
          priceARS: -100,
          stock: 5,
          active: true,
        }],
        updatedAt: serverTimestamp(),
      },
    ));
  });

  it('rechaza modificaciones de campos protegidos', async () => {
    await assertFails(updateDoc(
      doc(admin(), 'merchProducts', 'published-product'),
      {
        slug: 'slug-modificado',
        updatedAt: serverTimestamp(),
      },
    ));
  });
});
