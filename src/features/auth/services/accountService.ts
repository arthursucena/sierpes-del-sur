import { doc, getDoc, type DocumentData, type DocumentSnapshot } from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type { AppRole, AuthenticatedUser } from '../types/auth';

function isAppRole(value: unknown): value is AppRole {
  return value === 'member' || value === 'admin';
}

function parseAccount(snapshot: DocumentSnapshot<DocumentData>): AuthenticatedUser | null {
  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (typeof data.email !== 'string' || !isAppRole(data.role)) {
    throw new Error('Account document contains invalid data');
  }

  return {
    uid: snapshot.id,
    email: data.email,
    role: data.role,
    ...(typeof data.memberId === 'string' ? { memberId: data.memberId } : {}),
  };
}

export async function getAccount(uid: string): Promise<AuthenticatedUser | null> {
  const reference = doc(firestore, 'accounts', uid);
  const snapshot = await getDoc(reference);

  return parseAccount(snapshot);
}
