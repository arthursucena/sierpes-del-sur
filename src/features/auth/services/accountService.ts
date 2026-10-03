import { doc, getDoc, type DocumentData, type DocumentSnapshot } from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type { AppRole, AuthenticatedUser } from '../types/auth';

function isAppRole(value: unknown): value is AppRole {
  return value === 'visitor' || value === 'member' || value === 'admin';
}

function parseAccount(
  snapshot: DocumentSnapshot<DocumentData>,
): AuthenticatedUser | null {
  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (typeof data.email !== 'string' || !isAppRole(data.role)) {
    throw new Error('Account document contains invalid data');
  }

  if (
    data.role === 'member' &&
    (typeof data.memberId !== 'string' || !data.memberId.trim())
  ) {
    throw new Error('Member account is missing its member ID');
  }

  return {
    uid: snapshot.id,
    email: data.email,
    role: data.role,
    ...(typeof data.memberId === 'string' && data.memberId.trim()
      ? { memberId: data.memberId.trim() }
      : {}),
  };
}

export async function getAccount(
  uid: string,
): Promise<AuthenticatedUser | null> {
  const reference = doc(firestore, 'accounts', uid);
  const snapshot = await getDoc(reference);

  return parseAccount(snapshot);
}
