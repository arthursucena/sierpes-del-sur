import { claimAbandonedAvatarUpload } from '../../functions/src/memberAvatars/claimAbandonedAvatarUpload.js';
import { completeAbandonedAvatarUpload } from '../../functions/src/memberAvatars/completeAbandonedAvatarUpload.js';
import { processPendingAvatarDeletions } from '../../functions/src/memberAvatars/processPendingAvatarDeletions.js';
import { randomUUID } from 'node:crypto';
import { getAdminFirestore } from '../firebase/admin.js';
import type { AuthenticatedIdentity } from '../auth/requireAuth.js';
import { HttpsError } from '../../functions/src/transport/httpsError.js';
import { createExternalStorage } from '../../functions/src/storage/externalStorage.js';
import { resolveAvatarMember } from '../../functions/src/memberAvatars/resolveAvatarMember.js';
import { handleUploadMyAvatar } from '../../functions/src/memberAvatars/uploadMyAvatarCallable.js';
import { handleGetMemberAvatar } from '../../functions/src/memberAvatars/getMemberAvatarCallable.js';
import { uploadMyAvatarService } from '../../functions/src/memberAvatars/uploadMyAvatarService.js';
import { getMemberAvatarService } from '../../functions/src/memberAvatars/getMemberAvatarService.js';
import type { CallableRequest } from '../../functions/src/transport/httpsError.js';

function object(data: unknown) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpsError('invalid-argument', 'La solicitud no es válida.');
  return data as Record<string, unknown>;
}
const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,150}$/.test(value);
async function requireAdmin(uid: string) {
  const account = await getAdminFirestore().collection('accounts').doc(uid).get();
  if (!account.exists || account.get('role') !== 'admin') throw new HttpsError('permission-denied', 'Se requiere acceso administrativo.');
}
function callable(data: unknown, identity: AuthenticatedIdentity) {
  return {data, auth: {uid: identity.uid, token: {email: identity.email, email_verified: true}}} as CallableRequest<unknown>;
}

export async function createFileUpload(data: unknown, identity: AuthenticatedIdentity) {
  const value = object(data);
  const kind = value.kind;
  const maximum = kind === 'avatar' ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
  if ((kind !== 'avatar' && kind !== 'pdf') || !Number.isSafeInteger(value.size) || Number(value.size) <= 0 || Number(value.size) > maximum) {
    throw new HttpsError('invalid-argument', 'El archivo supera el tamaño permitido.');
  }
  if (kind === 'avatar' && !['image/jpeg', 'image/png', 'image/webp'].includes(String(value.mimeType))) throw new HttpsError('invalid-argument', 'La imagen no es válida.');
  if (kind === 'pdf' && (value.mimeType !== 'application/pdf' || !validId(value.bookId))) throw new HttpsError('invalid-argument', 'El libro no es válido.');
  if (kind === 'pdf') {
    await requireAdmin(identity.uid);
    if (!(await getAdminFirestore().collection('libraryBooks').doc(String(value.bookId)).get()).exists) throw new HttpsError('not-found', 'El libro no existe.');
  } else await resolveAvatarMember(getAdminFirestore(), identity.uid);
  const uploadId = randomUUID();
  const path = kind === 'pdf' ? `libraryBooks/${value.bookId}/${uploadId}.pdf` : `avatar-staging/${identity.uid}/${uploadId}`;
  const store = createExternalStorage(process.env, fetch, kind);
  const signedUrl = await store.signUpload(path);
  await getAdminFirestore().collection('externalUploadIntents').doc(uploadId).create({
    uid: identity.uid, kind, path, size: value.size, mimeType: value.mimeType,
    ...(kind === 'pdf' ? {bookId: value.bookId} : {}),
    expiresAt: Date.now() + 15 * 60 * 1000, status: 'pending', provider: 'supabase',
  });
  return {uploadId, signedUrl};
}

async function intent(data: Record<string, unknown>, identity: AuthenticatedIdentity, kind: string) {
  if (typeof data.uploadId !== 'string' || !/^[a-f0-9-]{36}$/.test(data.uploadId)) throw new HttpsError('invalid-argument', 'La carga no es válida.');
  const ref = getAdminFirestore().collection('externalUploadIntents').doc(data.uploadId);
  const snapshot = await ref.get();
  const record = snapshot.data();
  if (!record || record.uid !== identity.uid || record.kind !== kind || record.expiresAt < Date.now() || record.status !== 'pending') {
    throw new HttpsError('permission-denied', 'La autorización de carga venció o no te pertenece.');
  }
  return {ref, record};
}

export async function uploadMyAvatar(data: unknown, identity: AuthenticatedIdentity) {
  const value = object(data);
  await resolveAvatarMember(getAdminFirestore(), identity.uid);
  const {ref, record} = await intent(value, identity, 'avatar');
  const store = createExternalStorage();
  const metadata = await store.info(record.path);
  if (metadata.size !== record.size || metadata.contentType !== record.mimeType) throw new HttpsError('invalid-argument', 'La imagen no es válida.');
  const bytes = await store.read(record.path, 5 * 1024 * 1024, metadata.generation);
  const payload = {base64: bytes.toString('base64'), mimeType: record.mimeType, expectedVersion: value.expectedVersion};
  const result = await handleUploadMyAvatar(callable(payload, identity), input => uploadMyAvatarService(getAdminFirestore(), input));
  await ref.update({status: 'published'});
  // Staging cleanup is durable; failure does not undo a published avatar.
  await getAdminFirestore().collection('externalStorageCleanupJobs').doc(value.uploadId as string).set({path: record.path, generation: metadata.generation, status: 'pending', provider: 'supabase'});
  return result;
}

export async function getMemberAvatar(data: unknown, identity: AuthenticatedIdentity) {
  createExternalStorage();
  return handleGetMemberAvatar(callable(data, identity), input => getMemberAvatarService(getAdminFirestore(), input));
}

export async function attachLibraryPdf(data: unknown, identity: AuthenticatedIdentity) {
  const value = object(data);
  if (!validId(value.bookId)) throw new HttpsError('invalid-argument', 'El libro no es válido.');
  await requireAdmin(identity.uid);
  const {ref, record} = await intent(value, identity, 'pdf');
  if (record.bookId !== value.bookId) throw new HttpsError('permission-denied', 'La carga pertenece a otro libro.');
  const store = createExternalStorage(process.env, fetch, 'pdf');
  const metadata = await store.info(record.path);
  if (metadata.size !== record.size || metadata.size > 50 * 1024 * 1024 || metadata.contentType !== 'application/pdf') throw new HttpsError('failed-precondition', 'El PDF no cumple los requisitos.');
  const header = await store.range(record.path, 0, 4);
  if (new TextDecoder().decode(header.bytes) !== '%PDF-') throw new HttpsError('invalid-argument', 'El archivo no es un PDF válido.');
  const db = getAdminFirestore();
  const bookRef = db.collection('libraryBooks').doc(value.bookId);
  await db.runTransaction(async tx => {
    const [account, book, current] = await Promise.all([tx.get(db.collection('accounts').doc(identity.uid)), tx.get(bookRef), tx.get(ref)]);
    if (account.get('role') !== 'admin') throw new HttpsError('permission-denied', 'Se requiere acceso administrativo.');
    if (!book.exists) throw new HttpsError('not-found', 'El libro no existe.');
    if (current.get('status') !== 'pending' || current.get('expiresAt') < Date.now()) throw new HttpsError('failed-precondition', 'La carga ya fue utilizada o venció.');
    const previous = book.get('pdf');
    if (previous?.provider === 'supabase' && typeof previous.path === 'string' && typeof previous.generation === 'string' && previous.path !== record.path) {
      tx.create(db.collection('externalStorageCleanupJobs').doc(), {path: previous.path, generation: previous.generation, bookId: value.bookId, provider: 'supabase', status: 'pending'});
    }
    tx.update(bookRef, {pdf: {path: record.path, size: metadata.size, contentType: 'application/pdf', generation: metadata.generation, provider: 'supabase', uploadedAt: new Date().toISOString()}, updatedAt: new Date().toISOString()});
    tx.update(ref, {status: 'published', expiresAt: Number.MAX_SAFE_INTEGER});
  });
  return {attached: true, size: metadata.size, path: record.path};
}

/** Bounded maintenance operation; only administrators can request deletion. */
export async function cleanupExternalStorage(_data: unknown, identity: AuthenticatedIdentity) {
  await requireAdmin(identity.uid);
  createExternalStorage();
  const avatars = await processPendingAvatarDeletions();
  const db = getAdminFirestore();
  const expired = await db.collection('externalUploadIntents').where('expiresAt', '<', Date.now() - 2 * 60 * 60 * 1000).limit(20).get();
  for (const document of expired.docs) {
    const record = document.data();
    if (record.provider !== 'supabase' || typeof record.path !== 'string' || !['avatar', 'pdf'].includes(record.kind)) continue;
    if (!record.path.includes(document.id)) continue;
    try {
      const store = createExternalStorage(process.env, fetch, record.kind === 'pdf' ? 'pdf' : 'avatar');
      const metadata = await store.info(record.path);
      await db.collection('externalStorageCleanupJobs').doc(document.id).set({path: record.path, generation: metadata.generation, provider: 'supabase', status: 'pending'});
      await document.ref.update({status: 'cleaning', expiresAt: Number.MAX_SAFE_INTEGER});
    } catch (error) {
      if (error instanceof HttpsError && error.code === 'not-found') await document.ref.update({status: 'cleaned', expiresAt: Number.MAX_SAFE_INTEGER});
    }
  }
  const abandoned = await db.collection('avatarUploadIntents').where('provider', '==', 'supabase').where('status', '==', 'pending').limit(20).get();
  for (const document of abandoned.docs) {
    const claim = await claimAbandonedAvatarUpload(document.id);
    if (!claim) continue;
    try {
      const store = createExternalStorage();
      const path = document.get('objectPath') as string;
      try {
        const metadata = await store.info(path);
        await store.remove(path, metadata.generation);
      } catch (error) { if (!(error instanceof HttpsError && error.code === 'not-found')) throw error; }
      await completeAbandonedAvatarUpload(claim.memberId, claim.version, claim.leaseToken);
    } catch { /* Durable lease and intent remain available for a later retry. */ }
  }
  const jobs = await db.collection('externalStorageCleanupJobs').where('status', '==', 'pending').limit(20).get();
  const result = {completed: 0, failed: 0, skipped: 0};
  for (const doc of jobs.docs) {
    const job = doc.data();
    if (job.provider !== 'supabase' || typeof job.path !== 'string' || typeof job.generation !== 'string') { result.skipped++; continue; }
    const library = /^libraryBooks\/([A-Za-z0-9_-]{1,150})\/[a-f0-9-]{36}\.pdf$/.exec(job.path);
    if (!library && !/^avatar-staging\/[A-Za-z0-9_-]{1,128}\/[a-f0-9-]{36}$/.test(job.path)) { result.skipped++; continue; }
    if (library && (await db.collection('libraryBooks').doc(library[1]).get()).get('pdf')?.path === job.path) { result.skipped++; continue; }
    try {
      const store = createExternalStorage(process.env, fetch, library ? 'pdf' : 'avatar');
      await store.remove(job.path, job.generation);
      await doc.ref.update({status: 'completed'}); result.completed++;
    } catch { result.failed++; }
  }
  return {avatars, files: result};
}
