import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.GCLOUD_PROJECT;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (!projectId) {
  throw new Error('GCLOUD_PROJECT is required.');
}

if (!firestoreHost || !authHost) {
  throw new Error(
    'Refusing to bootstrap development data outside the Firebase emulators.',
  );
}

const app = initializeApp({ projectId });
const auth = getAuth(app);
const firestore = getFirestore(app);

const identities = [
  {
    uid: 'test-admin',
    email: 'admin@sierpes.local',
    password: 'SierpesAdmin2026!',
    displayName: 'Admin de Prueba',
  },
  {
    uid: 'test-user-socio',
    email: 'socio.prueba@sierpes.local',
    password: 'SierpesSocio2026!',
    displayName: 'Socio de Prueba',
  },
  {
    uid: 'test-user-socio-2',
    email: 'socio.dos@sierpes.local',
    password: 'SierpesSocioDos2026!',
    displayName: 'Segundo Socio',
  },
];

const documents = [
  {
    path: 'accounts/test-admin',
    data: {
      email: 'admin@sierpes.local',
      role: 'admin',
    },
  },
  {
    path: 'accounts/test-user-socio',
    data: {
      email: 'socio.prueba@sierpes.local',
      memberId: 'test-member-socio',
      role: 'member',
    },
  },
  {
    path: 'members/test-member-socio',
    data: {
      displayName: 'Socio de Prueba',
      email: 'socio.prueba@sierpes.local',
      status: 'active',
      joinedAt: '2026-09-30',
    },
  },
  {
    path: 'memberAccountClaims/test-member-socio',
    data: {
      uid: 'test-user-socio',
    },
  },
  {
    path: 'accounts/test-user-socio-2',
    data: {
      email: 'socio.dos@sierpes.local',
      memberId: 'test-member-socio-2',
      role: 'member',
    },
  },
  {
    path: 'members/test-member-socio-2',
    data: {
      displayName: 'Segundo Socio',
      email: 'socio.dos@sierpes.local',
      status: 'active',
      joinedAt: '2026-10-07',
    },
  },
  {
    path: 'memberAccountClaims/test-member-socio-2',
    data: {
      uid: 'test-user-socio-2',
    },
  },
  {
    path: 'weeklyTables/demo-cthulhu',
    data: {
      title: 'La llamada de Cthulhu',
      system: 'Call of Cthulhu',
      gameMasterName: 'Keeper de prueba',
      weekday: 3,
      startsAt: '20:00',
      timeZone: 'America/Argentina/Cordoba',
      locationName: 'Sierpes del Sur',
      capacity: 6,
      confirmedCount: 2,
      beginnerFriendly: true,
      status: 'open',
    },
  },
  {
    path: 'weeklyTables/demo-dnd',
    data: {
      title: 'La última puerta',
      system: 'Dungeons & Dragons',
      gameMasterName: 'DM de prueba',
      weekday: 5,
      startsAt: '21:00',
      timeZone: 'America/Argentina/Cordoba',
      locationName: 'Sierpes del Sur',
      capacity: 5,
      confirmedCount: 4,
      beginnerFriendly: true,
      status: 'open',
    },
  },
  {
    path: 'weeklyTables/demo-vampire',
    data: {
      title: 'Sombras de Rosario',
      system: 'Vampiro: La Mascarada',
      gameMasterName: 'Narrador de prueba',
      weekday: 6,
      startsAt: '20:30',
      timeZone: 'America/Argentina/Cordoba',
      locationName: 'Sierpes del Sur',
      capacity: 5,
      confirmedCount: 5,
      beginnerFriendly: false,
      status: 'open',
    },
  },
];

function canonical(value) {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nestedValue]) => [key, canonical(nestedValue)]),
    );
  }

  return value;
}

function equal(left, right) {
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

async function ensureIdentity(identity) {
  let user;

  try {
    user = await auth.getUser(identity.uid);
  } catch (error) {
    if (error?.code !== 'auth/user-not-found') {
      throw error;
    }

    user = await auth.createUser(identity);

    console.log(`✓ Created Auth user ${identity.uid}`);
    return;
  }

  if (user.email !== identity.email) {
    throw new Error(
      `Auth user ${identity.uid} has unexpected email ${user.email ?? '(none)'}.`,
    );
  }

  await auth.updateUser(identity.uid, {
    password: identity.password,
    displayName: identity.displayName,
    emailVerified: true,
    disabled: false,
  });

  console.log(`✓ Verified Auth user ${identity.uid}`);
}

async function ensureDocument(fixture) {
  const reference = firestore.doc(fixture.path);
  const snapshot = await reference.get();

  if (!snapshot.exists) {
    await reference.set(fixture.data);
    console.log(`✓ Created ${fixture.path}`);
    return;
  }

  if (!equal(snapshot.data(), fixture.data)) {
    throw new Error(
      `${fixture.path} differs from the canonical development fixture. ` +
      'Refusing to overwrite it.',
    );
  }

  console.log(`✓ Verified ${fixture.path}`);
}

try {
  for (const identity of identities) {
    await ensureIdentity(identity);
  }

  for (const document of documents) {
    await ensureDocument(document);
  }

  console.log('');
  console.log('✓ Development environment is canonical');
  console.log('  admin: admin@sierpes.local');
  console.log('  member: socio.prueba@sierpes.local');
  console.log('  second member: socio.dos@sierpes.local');
  console.log('  weekly tables: 3');
} finally {
  await deleteApp(app);
}
