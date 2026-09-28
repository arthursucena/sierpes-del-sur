import { connectAuthEmulator, getAuth } from 'firebase/auth';

import { firebaseApp } from './app';

export const firebaseAuth = getAuth(firebaseApp);

firebaseAuth.languageCode = 'es';

if (
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'
) {
  connectAuthEmulator(firebaseAuth, 'http://127.0.0.1:9099', {
    disableWarnings: true,
  });
}
