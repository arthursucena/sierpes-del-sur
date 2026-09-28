import {
  browserLocalPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';

import { firebaseAuth } from '../../../services/firebase/auth';

export async function signIn(email: string, password: string) {
  await setPersistence(firebaseAuth, browserLocalPersistence);

  return signInWithEmailAndPassword(firebaseAuth, email, password);
}

export function signOutCurrentUser() {
  return signOut(firebaseAuth);
}
