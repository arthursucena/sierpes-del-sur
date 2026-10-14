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

async function identity(target?: string) {
  const user = firebaseAuth.currentUser;
  if (!user?.emailVerified) throw new Error('MEMBER_IDENTITY_REQUIRED');
  const account = await getDoc(doc(firestore, 'accounts', user.uid));
  const role = account.get('role');
  const memberId: unknown = target ?? account.get('memberId');
  if (
    !account.exists() ||
    !['member', 'admin'].includes(role) ||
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

export async function readMyMemberProfile() {
  const { uid, memberId } = await identity();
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
export async function readMemberLegajo(target?: string) {
  const { uid, memberId, member } = await identity(target);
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
