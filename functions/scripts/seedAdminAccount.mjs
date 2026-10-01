import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;

if (!emulatorHost) {
  throw new Error(
    'Refusing to seed the admin account without FIRESTORE_EMULATOR_HOST. This script is emulator-only.',
  );
}

if (!projectId) {
  throw new Error('Refusing to seed the admin account without GCLOUD_PROJECT.');
}

initializeApp({ projectId });

const firestore = getFirestore();
const adminUid = 'test-admin';
const adminEmail = 'admin@sierpes.local';

const reference = firestore.collection('accounts').doc(adminUid);
const existing = await reference.get();

if (existing.exists) {
  const data = existing.data();

  if (data?.role !== 'admin' || data?.email !== adminEmail) {
    throw new Error(
      'accounts/test-admin already exists with unexpected data. Refusing to overwrite it.',
    );
  }

  console.log('✓ Development admin account already exists');
  console.log('  uid: test-admin');
  console.log('  email: admin@sierpes.local');
  console.log('  role: admin');
  process.exit(0);
}

await reference.set({
  email: adminEmail,
  role: 'admin',
});

console.log('✓ Development admin account created');
console.log('  uid: test-admin');
console.log('  email: admin@sierpes.local');
console.log('  role: admin');
