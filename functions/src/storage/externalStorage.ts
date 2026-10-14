import {StorageClient} from "@supabase/storage-js";
import {HttpsError} from "../transport/httpsError";

export function externalStorageConfig(env: NodeJS.ProcessEnv = process.env, kind: 'avatar' | 'pdf' = 'avatar') {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = kind === 'avatar' ? env.SUPABASE_AVATAR_BUCKET : env.SUPABASE_LIBRARY_BUCKET;
  if (env.STORAGE_PROVIDER !== "supabase" || !url || !key || !bucket) {
    throw new HttpsError("unavailable", "El servicio de archivos todavía no está configurado.");
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      !/^[a-z0-9-]{1,63}$/.test(bucket)) {
    throw new HttpsError("unavailable", "La configuración del servicio de archivos no es válida.");
  }
  if (!env.VERCEL && env.EXTERNAL_STORAGE_ALLOW_LOCAL_NETWORK !== "true") {
    throw new HttpsError("unavailable", "El almacenamiento externo está deshabilitado en desarrollo.");
  }
  return {url, key, bucket};
}

export function validateObjectPath(path: string) {
  if (!path || path.length > 512 || path.split('/').some(part => !/^[A-Za-z0-9_.-]+$/.test(part) || part === '.' || part === '..')) {
    throw new HttpsError("invalid-argument", "La ruta del archivo no es válida.");
  }
}

/** Encode the provider's immutable object version in the existing generation format. */
export function externalGeneration(version: string) {
  if (!version || version.length > 128) throw new HttpsError("unavailable", "No pudimos verificar la versión del archivo.");
  return BigInt(`0x${Buffer.from(version).toString('hex')}`).toString();
}

export function createExternalStorage(
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch,
  kind: 'avatar' | 'pdf' = 'avatar',
) {
  const config = externalStorageConfig(env, kind);
  const limitedFetch: typeof fetch = (input, init) => fetcher(input, {
    ...init,
    signal: AbortSignal.any([...(init?.signal ? [init.signal] : []), AbortSignal.timeout(30000)]),
    redirect: 'error',
  });
  const client = new StorageClient(`${config.url}/storage/v1`, {
    apikey: config.key, Authorization: `Bearer ${config.key}`,
  }, limitedFetch);
  const files = client.from(config.bucket);
  async function ready() {
    const {data, error} = await client.getBucket(config.bucket);
    if (error || !data || data.public !== false || !data.file_size_limit ||
        data.file_size_limit > (kind === 'avatar' ? 5 : 50) * 1024 * 1024) {
      throw new HttpsError("unavailable", "El almacenamiento privado no está disponible.");
    }
  }
  async function info(path: string) {
    validateObjectPath(path);
    await ready();
    const {data, error} = await files.info(path);
    if (error || !data) throw new HttpsError("not-found", "El archivo no está disponible.");
    if (!Number.isSafeInteger(data.size) || !data.size || data.size < 1) {
      throw new HttpsError("unavailable", "Los datos del archivo no son válidos.");
    }
    return {size: data.size, contentType: data.contentType, generation: externalGeneration(data.version)};
  }
  async function range(path: string, begin: number, end: number) {
    validateObjectPath(path);
    if (!Number.isSafeInteger(begin) || !Number.isSafeInteger(end) || begin < 0 || end < begin || end - begin + 1 > 1024 * 1024) {
      throw new HttpsError("invalid-argument", "El rango no es válido.");
    }
    await ready();
    const response = await limitedFetch(`${config.url}/storage/v1/object/authenticated/${config.bucket}/${path}`, {
      headers: {apikey: config.key, Authorization: `Bearer ${config.key}`, Range: `bytes=${begin}-${end}`},
    });
    const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
    const total = Number(match?.[3]);
    if (response.status !== 206 || !match || Number(match[1]) !== begin ||
        Number(match[2]) !== Math.min(end, total - 1) || !Number.isSafeInteger(total) || total <= begin || !response.body) {
      await response.body?.cancel();
      throw new HttpsError("unavailable", "No pudimos verificar el archivo.");
    }
    const expected = Number(match[2]) - begin + 1;
    const bytes = new Uint8Array(expected);
    const reader = response.body.getReader();
    let count = 0;
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        if (count + value.length > expected) throw new HttpsError("unavailable", "El archivo no es válido.");
        bytes.set(value, count); count += value.length;
      }
    } finally { await reader.cancel(); }
    if (count !== expected) throw new HttpsError("unavailable", "El archivo no es válido.");
    return {bytes, total};
  }
  return {
    info, range,
    async upload(path: string, bytes: Buffer, contentType: string) {
      validateObjectPath(path); await ready();
      const {error} = await files.upload(path, bytes, {contentType, upsert: false, cacheControl: '0'});
      if (error) throw new HttpsError("unavailable", "No pudimos guardar el archivo.");
      return info(path);
    },
    async signUpload(path: string) {
      validateObjectPath(path); await ready();
      const {data, error} = await files.createSignedUploadUrl(path, {upsert: false});
      if (error || !data) throw new HttpsError("unavailable", "No pudimos preparar la carga.");
      const signed = new URL(data.signedUrl);
      if (signed.origin !== config.url || !signed.pathname.startsWith('/storage/v1/object/upload/sign/')) {
        throw new HttpsError("unavailable", "La autorización de carga no es válida.");
      }
      return data.signedUrl;
    },
    async read(path: string, maximum: number, generation?: string) {
      const metadata = await info(path);
      if (metadata.size > maximum || (generation && generation !== metadata.generation)) {
        throw new HttpsError("unavailable", "La versión del archivo no es válida.");
      }
      const result = Buffer.alloc(metadata.size);
      for (let start = 0; start < metadata.size; start += 1024 * 1024) {
        const part = await range(path, start, Math.min(metadata.size - 1, start + 1024 * 1024 - 1));
        if (part.total !== metadata.size) throw new HttpsError("unavailable", "El archivo cambió.");
        result.set(part.bytes, start);
      }
      return result;
    },
    async remove(path: string, generation: string) {
      let metadata;
      try { metadata = await info(path); }
      catch (error) { if (error instanceof HttpsError && error.code === 'not-found') return; throw error; }
      if (metadata.generation !== generation) throw new HttpsError("failed-precondition", "La versión del archivo cambió.");
      const {error} = await files.remove([path]);
      if (error) throw new HttpsError("unavailable", "No pudimos eliminar el archivo anterior.");
    },
  };
}
