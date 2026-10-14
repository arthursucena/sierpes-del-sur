import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { createApiHandler } from '../../server/api/handler';
import { operations } from '../../server/api/operations';
import { getAdminFirestore } from '../../server/firebase/admin';
import { readStoredPdf } from '../../server/storage/readPdf';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = 'demo-vercel-storage-integration';
const originalFetch = globalThis.fetch;
const objects = new Map<string, { bytes: Buffer; contentType: string; version: string }>();
const identity = (uid: string) => ({ uid, email: `${uid}@example.test`, emailVerified: true as const });
const call = (uid: string, name: string, data: unknown) => createApiHandler(operations, async () => identity(uid))(new Request(`https://club.example/api/rpc/${name}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }),
}));
async function clear() {
  if (host !== '127.0.0.1:18380') throw new Error('Dedicated migration emulator required');
  await originalFetch(`http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
}
async function simulateUpload(uid: string, kind: 'avatar' | 'pdf', bytes: Buffer, bookId?: string) {
  const mimeType = kind === 'avatar' ? 'image/png' : 'application/pdf';
  const response = await call(uid, 'createFileUpload', {kind, size: bytes.length, mimeType, ...(bookId ? {bookId} : {})});
  expect(response.status).toBe(200);
  const {data} = await response.json();
  const intent = await getAdminFirestore().collection('externalUploadIntents').doc(data.uploadId).get();
  objects.set(`${kind === 'avatar' ? 'avatars' : 'library'}/${intent.get('path')}`, {bytes, contentType: mimeType, version: 'original-v1'});
  return data.uploadId as string;
}

describe.skipIf(host !== '127.0.0.1:18380')('external storage with actual authorization and transactions', () => {
  beforeAll(() => {
    process.env.FIREBASE_PROJECT_ID = projectId;
    for (const [name, value] of Object.entries({STORAGE_PROVIDER: 'supabase', SUPABASE_URL: 'https://project.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test-key', SUPABASE_AVATAR_BUCKET: 'avatars', SUPABASE_LIBRARY_BUCKET: 'library', EXTERNAL_STORAGE_ALLOW_LOCAL_NETWORK: 'true'})) vi.stubEnv(name, value);
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.hostname !== 'project.supabase.co') return originalFetch(input, init);
      const path = url.pathname.replace('/storage/v1/', '');
      if (path.startsWith('bucket/')) return Response.json({public: false, file_size_limit: path.endsWith('library') ? 50 * 1024 * 1024 : 5 * 1024 * 1024});
      if (path.startsWith('object/upload/sign/')) return Response.json({url: `/${path}?token=test-token`});
      if (path.startsWith('object/info/')) {
        const item = objects.get(path.replace('object/info/', ''));
        return item ? Response.json({size: item.bytes.length, content_type: item.contentType, version: item.version}) : Response.json({message: 'Missing'}, {status: 404});
      }
      if (path.startsWith('object/authenticated/')) {
        const item = objects.get(path.replace('object/authenticated/', ''));
        if (!item) return new Response(null, {status: 404});
        const range = /^bytes=(\d+)-(\d+)$/.exec(new Headers(init?.headers).get('range') ?? '');
        const start = Number(range?.[1]); const end = Math.min(Number(range?.[2]), item.bytes.length - 1);
        return new Response(item.bytes.subarray(start, end + 1), {status: 206, headers: {'Content-Range': `bytes ${start}-${end}/${item.bytes.length}`}});
      }
      if (path.startsWith('object/') && init?.method === 'DELETE') {
        const body = JSON.parse(String(init.body));
        for (const prefix of body.prefixes) objects.delete(`${path.replace('object/', '')}/${prefix}`);
        return Response.json([]);
      }
      if (path.startsWith('object/') && init?.method === 'POST') {
        const key = path.replace('object/', '');
        if (objects.has(key)) return Response.json({message: 'Already exists'}, {status: 409});
        objects.set(key, {bytes: Buffer.from(init.body as Uint8Array), contentType: new Headers(init.headers).get('content-type') ?? '', version: `version-${objects.size + 1}`});
        return Response.json({Key: key});
      }
      throw new Error('Unexpected storage request');
    });
  });
  beforeEach(async () => {
    await clear(); objects.clear();
    const db = getAdminFirestore();
    await Promise.all([
      db.collection('accounts').doc('member').set({role: 'member', memberId: 'member-1'}),
      db.collection('members').doc('member-1').set({status: 'active'}),
      db.collection('accounts').doc('admin').set({role: 'admin'}),
      db.collection('libraryBooks').doc('book-1').set({published: false, access: 'public'}),
    ]);
  });
  afterAll(async () => { await clear(); await getAdminFirestore().terminate(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it('preserves avatar processing, immutable publication, and the existing read response', async () => {
    const image = await sharp({create: {width: 32, height: 32, channels: 3, background: '#227755'}}).png().toBuffer();
    const uploadId = await simulateUpload('member', 'avatar', image);
    const uploaded = await call('member', 'uploadMyAvatar', {uploadId, expectedVersion: null});
    expect(uploaded.status).toBe(200);
    const version = (await uploaded.json()).data.version;
    const record = await getAdminFirestore().collection('memberAvatars').doc('member-1').get();
    expect(record.get('provider')).toBe('supabase');
    expect(record.get('version')).toBe(version);
    const read = await call('member', 'getMemberAvatar', {memberId: 'member-1'});
    expect(read.status).toBe(200);
    const avatar = (await read.json()).data;
    expect(avatar.version).toBe(version);
    expect(avatar.contentType).toBe('image/webp');
    expect(Buffer.from(avatar.base64, 'base64').toString('ascii', 8, 12)).toBe('WEBP');
  });
  it('prevents an upload intent from being used by another account', async () => {
    const image = await sharp({create: {width: 8, height: 8, channels: 3, background: '#227755'}}).png().toBuffer();
    const uploadId = await simulateUpload('member', 'avatar', image);
    expect((await call('admin', 'uploadMyAvatar', {uploadId, expectedVersion: null})).status).not.toBe(200);
    expect((await getAdminFirestore().collection('memberAvatars').get()).empty).toBe(true);
  });
  it('retains the avatar version conflict instead of overwriting a newer image', async () => {
    const image = await sharp({create: {width: 8, height: 8, channels: 3, background: '#227755'}}).png().toBuffer();
    const first = await simulateUpload('member', 'avatar', image);
    const second = await simulateUpload('member', 'avatar', image);
    expect((await call('member', 'uploadMyAvatar', {uploadId: first, expectedVersion: null})).status).toBe(200);
    expect((await call('member', 'uploadMyAvatar', {uploadId: second, expectedVersion: null})).status).toBe(409);
  });
  it('only lets administrators prepare library PDF uploads', async () => {
    expect((await call('member', 'createFileUpload', {kind: 'pdf', bookId: 'book-1', mimeType: 'application/pdf', size: 100})).status).toBe(403);
  });
  it('attaches a verified PDF and reads published public content in bounded version-pinned ranges', async () => {
    const bytes = Buffer.from('%PDF-1.7\nfixture');
    const uploadId = await simulateUpload('admin', 'pdf', bytes, 'book-1');
    const attached = await call('admin', 'attachLibraryPdf', {bookId: 'book-1', uploadId});
    expect(attached.status).toBe(200);
    const request = (etag?: string) => new Request('https://club.example/api/library/storage-read?bookId=book-1', {headers: {Range: 'bytes=0-4', ...(etag ? {'If-Match': etag} : {})}});
    expect((await readStoredPdf(request())).status).toBe(403);
    await getAdminFirestore().collection('libraryBooks').doc('book-1').update({published: true});
    const response = await readStoredPdf(request());
    expect(response.status).toBe(206);
    expect(await response.text()).toBe('%PDF-');
    expect(response.headers.get('etag')).toBeTruthy();
    expect((await readStoredPdf(request('"stale-version"'))).status).toBe(412);
    await getAdminFirestore().collection('libraryBooks').doc('book-1').update({access: 'members'});
    expect((await readStoredPdf(request())).status).toBe(403);
  });
  it('rejects a file that claims to be PDF but lacks a PDF header', async () => {
    const uploadId = await simulateUpload('admin', 'pdf', Buffer.from('not-a-pdf'), 'book-1');
    expect((await call('admin', 'attachLibraryPdf', {bookId: 'book-1', uploadId})).status).toBe(400);
    expect((await getAdminFirestore().collection('libraryBooks').doc('book-1').get()).get('pdf')).toBeUndefined();
  });
  it('keeps cleanup administrative and preserves the current published avatar', async () => {
    const image = await sharp({create: {width: 8, height: 8, channels: 3, background: '#227755'}}).png().toBuffer();
    const uploadId = await simulateUpload('member', 'avatar', image);
    expect((await call('member', 'uploadMyAvatar', {uploadId, expectedVersion: null})).status).toBe(200);
    const record = await getAdminFirestore().collection('memberAvatars').doc('member-1').get();
    expect((await call('member', 'cleanupExternalStorage', {})).status).toBe(403);
    expect((await call('admin', 'cleanupExternalStorage', {})).status).toBe(200);
    expect(objects.has(`avatars/${record.get('objectPath')}`)).toBe(true);
    const intent = await getAdminFirestore().collection('externalUploadIntents').doc(uploadId).get();
    expect(objects.has(`avatars/${intent.get('path')}`)).toBe(false);
  });
  it('cleans an expired unconsumed upload only after the signed token window has ended', async () => {
    const uploadId = await simulateUpload('admin', 'pdf', Buffer.from('%PDF-fixture'), 'book-1');
    const ref = getAdminFirestore().collection('externalUploadIntents').doc(uploadId);
    await ref.update({expiresAt: Date.now() - 3 * 60 * 60 * 1000});
    const path = (await ref.get()).get('path');
    expect((await call('admin', 'cleanupExternalStorage', {})).status).toBe(200);
    expect(objects.has(`library/${path}`)).toBe(false);
    expect((await getAdminFirestore().collection('libraryBooks').doc('book-1').get()).get('pdf')).toBeUndefined();
  });
  it('protects an in-use PDF even if a cleanup job is mistakenly queued', async () => {
    const uploadId = await simulateUpload('admin', 'pdf', Buffer.from('%PDF-fixture'), 'book-1');
    expect((await call('admin', 'attachLibraryPdf', {bookId: 'book-1', uploadId})).status).toBe(200);
    const pdf = (await getAdminFirestore().collection('libraryBooks').doc('book-1').get()).get('pdf');
    await getAdminFirestore().collection('externalStorageCleanupJobs').doc('wrong-job').set({path: pdf.path, generation: pdf.generation, provider: 'supabase', status: 'pending'});
    expect((await call('admin', 'cleanupExternalStorage', {})).status).toBe(200);
    expect(objects.has(`library/${pdf.path}`)).toBe(true);
  });

});
