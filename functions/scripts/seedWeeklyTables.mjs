import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;

if (!emulatorHost) {
  throw new Error(
    'Refusing to seed weekly tables without FIRESTORE_EMULATOR_HOST. This script is emulator-only.',
  );
}

if (!projectId) {
  throw new Error('Refusing to seed weekly tables without GCLOUD_PROJECT.');
}

initializeApp({
  projectId,
});

const firestore = getFirestore();

const weeklyTables = [
  {
    id: 'demo-cthulhu',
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
    id: 'demo-dnd',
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
    id: 'demo-vampire',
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

const batch = firestore.batch();

for (const weeklyTable of weeklyTables) {
  const reference = firestore.collection('weeklyTables').doc(weeklyTable.id);
  batch.set(reference, weeklyTable.data);
}

await batch.commit();

console.log(`✓ Seeded ${weeklyTables.length} weekly tables into ${emulatorHost}`);

for (const weeklyTable of weeklyTables) {
  console.log(`  - ${weeklyTable.id}`);
}
