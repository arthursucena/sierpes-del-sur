import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

import { firebaseApp } from './app';

export const firebaseFunctions = getFunctions(firebaseApp, 'southamerica-east1');

if (
  import.meta.env.DEV &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'
) {
  connectFunctionsEmulator(firebaseFunctions, '127.0.0.1', 5001);
}
