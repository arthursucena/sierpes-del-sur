import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { firebaseAuth } from '../../../services/firebase/auth';
import { firestore } from '../../../services/firebase/firestore';
import {
  normalizeMemberProfile,
  defaultMemberProfileVisibility,
} from '../../../../functions/src/domain/memberProfile';
import { buildMemberActivity } from '../../../../functions/src/domain/parseMemberActivity';
import { projectMemberLegajo } from '../../../../functions/src/domain/projectMemberLegajo';
import type { MemberSocialProfile } from './memberProfileService';

type MemberIdentity = Awaited<ReturnType<typeof loadIdentity>>;

const pendingIdentities = new Map<string, Promise<MemberIdentity>>();

function identity(target?: string, ownMemberId?: string): Promise<MemberIdentity> {
  const user = firebaseAuth.currentUser;
  if (!user?.emailVerified) {
    return Promise.reject(new Error('MEMBER_IDENTITY_REQUIRED'));
  }

  const key = `${user.uid}:${target ?? ''}:${ownMemberId ?? ''}`;
  const existing = pendingIdentities.get(key);
  if (existing) return existing;

  const pending = loadIdentity(target, ownMemberId);
  pendingIdentities.set(key, pending);

  void pending.then(
    () => {
      if (pendingIdentities.get(key) === pending) pendingIdentities.delete(key);
    },
    () => {
      if (pendingIdentities.get(key) === pending) pendingIdentities.delete(key);
    },
  );

  return pending;
}

async function loadIdentity(target?: string, ownMemberId?: string) {
  const user = firebaseAuth.currentUser;
  if (!user?.emailVerified) throw new Error('MEMBER_IDENTITY_REQUIRED');
  const account = ownMemberId && !target
    ? null
    : await getDoc(doc(firestore, 'accounts', user.uid));
  const role = account?.get('role');
  const memberId: unknown = ownMemberId && !target
    ? ownMemberId
    : target ?? account?.get('memberId');
  if (
    (account !== null && (!account.exists() || !['member', 'admin'].includes(role))) ||
    typeof memberId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,150}$/.test(memberId) ||
    (target && role !== 'admin')
  )
    throw new Error('MEMBER_IDENTITY_REQUIRED');
  const member = await getDoc(doc(firestore, 'members', memberId));
  if (!member.exists()) throw new Error('MEMBER_NOT_FOUND');
  return { uid: user.uid, memberId, member };
}
function assertCurrentUser(uid: string) {
  if (firebaseAuth.currentUser?.uid !== uid || !firebaseAuth.currentUser.emailVerified) {
    throw new Error('MEMBER_IDENTITY_CHANGED');
  }
}

export async function readMyMemberProfile(ownMemberId?: string) {
  const { uid, memberId } = await identity(undefined, ownMemberId);
  const snapshot = await getDoc(doc(firestore, 'memberProfiles', memberId));
  const profile = snapshot.exists()
    ? normalizeMemberProfile(snapshot.data())
    : {
        publicName: '',
        bio: '',
        favoriteSystems: [],
        visibility: { ...defaultMemberProfileVisibility },
      };
  assertCurrentUser(uid);
  return { memberId, profile };
}

export async function saveMyMemberProfile(value: MemberSocialProfile) {
  const profile = normalizeMemberProfile(value);
  const { uid, memberId } = await identity();
  assertCurrentUser(uid);
  await setDoc(doc(firestore, 'memberProfiles', memberId), profile);
  assertCurrentUser(uid);
  return { memberId, profile };
}

/** Read institutional facts; ownership is enforced by Firestore rules. */
export async function readMemberLegajo(target?: string, ownMemberId?: string) {
  const { uid, memberId, member } = await identity(target, ownMemberId);
  const activities = await getDocs(
    query(collection(firestore, 'memberActivityEvents'), where('memberId', '==', memberId)),
  );
  const projection = projectMemberLegajo(
    activities.docs.map((activity) => {
      const data = activity.data();
      if (data.memberId !== memberId || !(data.occurredAt instanceof Timestamp)) {
        throw new Error('INVALID_MEMBER_ACTIVITY_DATA');
      }
      return buildMemberActivity(activity.id, {
        ...data,
        occurredAt: data.occurredAt.toDate().toISOString(),
      });
    }),
  );
  assertCurrentUser(uid);
  return {
    memberId,
    displayName: member.get('displayName'),
    email: member.get('email'),
    status: member.get('status'),
    joinedAt: member.get('joinedAt'),
    ...projection,
  };
}
