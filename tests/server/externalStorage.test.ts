import { describe, expect, it, vi } from 'vitest';
import { createExternalStorage, externalGeneration, externalStorageConfig, validateObjectPath } from '../../functions/src/storage/externalStorage';

const env = {
  STORAGE_PROVIDER: 'supabase', SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'server-only-test-key', SUPABASE_AVATAR_BUCKET: 'avatars',
  SUPABASE_LIBRARY_BUCKET: 'library', EXTERNAL_STORAGE_ALLOW_LOCAL_NETWORK: 'true',
};
function fetcher(options: { public?: boolean; status?: number; range?: string; bytes?: string; limit?: number } = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/bucket/')) return Response.json({ id: 'avatars', public: options.public ?? false, file_size_limit: options.limit ?? 5 * 1024 * 1024 });
    if (url.includes('/object/info/')) return Response.json({ size: 5, content_type: 'image/webp', version: 'object-v1' });
    if (url.includes('/object/upload/sign/')) return Response.json({ url: '/object/upload/sign/avatars/one.webp?token=temporary' });
    if (url.includes('/object/authenticated/')) return new Response(options.bytes ?? '12345', { status: options.status ?? 206, headers: { 'Content-Range': options.range ?? 'bytes 0-4/5' } });
    return Response.json({ Key: 'avatars/one.webp' });
  });
}

describe('private external storage adapter', () => {
  it('fails closed when credentials are missing or the endpoint is arbitrary', () => {
    expect(() => externalStorageConfig({})).toThrow();
    expect(() => externalStorageConfig({ ...env, SUPABASE_URL: 'http://localhost' })).toThrow();
    expect(() => externalStorageConfig({ ...env, EXTERNAL_STORAGE_ALLOW_LOCAL_NETWORK: undefined })).toThrow();
  });
  it.each(['../secret', 'one//two', '/secret', 'https://evil.example', 'one/../../secret'])('rejects path traversal %s', path => {
    expect(() => validateObjectPath(path)).toThrow();
  });
  it('retains provider versions losslessly in the existing numeric generation format', () => {
    expect(externalGeneration('object-v1')).toMatch(/^[1-9][0-9]*$/);
    expect(externalGeneration('object-v1')).not.toBe(externalGeneration('object-v2'));
  });
  it('refuses a public bucket and oversized bucket configuration', async () => {
    await expect(createExternalStorage(env, fetcher({ public: true })).info('one.webp')).rejects.toMatchObject({ code: 'unavailable' });
    await expect(createExternalStorage(env, fetcher({ limit: 50 * 1024 * 1024 })).info('one.webp')).rejects.toMatchObject({ code: 'unavailable' });
  });
  it('returns a single-object signed upload URL without returning server credentials', async () => {
    const url = await createExternalStorage(env, fetcher()).signUpload('one.webp');
    expect(url).toBe('https://project.supabase.co/storage/v1/object/upload/sign/avatars/one.webp?token=temporary');
    expect(url).not.toContain(env.SUPABASE_SERVICE_ROLE_KEY);
  });
  it('reads bounded verified ranges and validates the immutable object version', async () => {
    const store = createExternalStorage(env, fetcher());
    expect((await store.read('one.webp', 5, externalGeneration('object-v1'))).toString()).toBe('12345');
    await expect(store.read('one.webp', 4)).rejects.toMatchObject({ code: 'unavailable' });
    await expect(store.read('one.webp', 5, externalGeneration('object-v2'))).rejects.toMatchObject({ code: 'unavailable' });
  });
  it.each([{ status: 200 }, { range: 'bytes 1-5/6' }, { bytes: '123456' }, { bytes: '1234' }])('rejects unbounded or inconsistent upstream responses: %j', async options => {
    await expect(createExternalStorage(env, fetcher(options)).range('one.webp', 0, 4)).rejects.toMatchObject({ code: 'unavailable' });
  });
  it('never deletes an object whose version differs from the cleanup job', async () => {
    const network = fetcher();
    await expect(createExternalStorage(env, network).remove('one.webp', externalGeneration('object-v2'))).rejects.toMatchObject({ code: 'failed-precondition' });
    expect(network.mock.calls.some(([url]) => String(url).endsWith('/object/avatars'))).toBe(false);
  });
});
