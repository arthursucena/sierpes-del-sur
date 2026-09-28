import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';

import { firebaseAuth } from '../../../services/firebase/auth';
import type { RegistrationInput } from '../types/auth';

export async function signIn(email: string, password: string) {
  await setPersistence(firebaseAuth, browserLocalPersistence);

  return signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
}

export async function register(input: RegistrationInput) {
  const credential = await createUserWithEmailAndPassword(
    firebaseAuth,
    input.email.trim().toLowerCase(),
    input.password,
  );

  await sendEmailVerification(credential.user);

  return credential.user;
}

export async function signOutCurrentUser() {
  return signOut(firebaseAuth);
}

export async function sendVerificationToCurrentUser() {
  const user = firebaseAuth.currentUser;

  if (!user) {
    throw new Error('No authenticated user');
  }

  if (user.emailVerified) {
    return;
  }

  await sendEmailVerification(user);
}

export async function refreshCurrentUser() {
  const user = firebaseAuth.currentUser;

  if (!user) {
    throw new Error('No authenticated user');
  }

  await reload(user);
  await user.getIdToken(true);

  return user;
}
