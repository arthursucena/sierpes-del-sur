import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type { CreateMemberInput, Member } from '../types/member';

function isMemberStatus(value: unknown): value is Member['status'] {
  return value === 'active' || value === 'inactive';
}

function parseMember(snapshot: DocumentSnapshot<DocumentData>): Member | null {
  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  if (typeof data.displayName !== 'string') {
    throw new Error(`Invalid member displayName: ${typeof data.displayName}`);
  }

  if (typeof data.email !== 'string') {
    throw new Error(`Invalid member email: ${typeof data.email}`);
  }

  if (!isMemberStatus(data.status)) {
    throw new Error(`Invalid member status: ${String(data.status)}`);
  }

  if (typeof data.joinedAt !== 'string') {
    throw new Error(`Invalid member joinedAt: ${typeof data.joinedAt}`);
  }

  return {
    id: snapshot.id,
    displayName: data.displayName,
    email: data.email,
    status: data.status,
    joinedAt: data.joinedAt,
    ...(typeof data.avatarUrl === 'string' ? { avatarUrl: data.avatarUrl } : {}),
  };
}

export async function getMember(memberId: string): Promise<Member | null> {
  const reference = doc(firestore, 'members', memberId);
  const snapshot = await getDoc(reference);

  return parseMember(snapshot);
}

export async function getMembers(): Promise<Member[]> {
  const snapshot = await getDocs(collection(firestore, 'members'));

  return snapshot.docs.map((document) => {
    const member = parseMember(document);

    if (!member) {
      throw new Error('Member query returned a missing document');
    }

    return member;
  });
}

export async function createMember(input: CreateMemberInput): Promise<string> {
  const reference = await addDoc(collection(firestore, 'members'), {
    displayName: input.displayName.trim(),
    email: input.email.trim().toLowerCase(),
    status: input.status,
    joinedAt: input.joinedAt,
  });

  return reference.id;
}
