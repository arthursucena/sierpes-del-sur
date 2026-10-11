import { connectStorageEmulator, getStorage } from 'firebase/storage';

import { firebaseApp } from './app';

export const firebaseStorage = getStorage(firebaseApp);

if (
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'
) {
  connectStorageEmulator(firebaseStorage, '127.0.0.1', 9199);
}
