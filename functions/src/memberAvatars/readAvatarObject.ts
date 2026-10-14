import {createExternalStorage} from "../storage/externalStorage";
import {getStorage} from "firebase-admin/storage";
import {avatarObjectPath} from "./avatarRecord";
import {getAvatarStorageConfig} from "./avatarStorageConfig";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export async function readAvatarObject(
  memberId: string,
  version: string,
  objectPath: string,
): Promise<Buffer> {
  const expectedPath = avatarObjectPath(memberId, version);

  if (objectPath !== expectedPath) {
    throw new Error("INVALID_AVATAR_RECORD");
  }

  if (process.env.STORAGE_PROVIDER === "supabase") {
    const store = createExternalStorage();
    const metadata = await store.info(objectPath);
    if (metadata.contentType !== "image/webp") throw new Error("INVALID_AVATAR_OBJECT");
    return store.read(objectPath, MAX_AVATAR_BYTES, metadata.generation);
  }
  const {bucket} = getAvatarStorageConfig();
  const file = getStorage().bucket(bucket).file(objectPath);

  const [metadata] = await file.getMetadata();
  const size = Number(metadata.size);

  if (
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > MAX_AVATAR_BYTES ||
    metadata.contentType !== "image/webp"
  ) {
    throw new Error("INVALID_AVATAR_OBJECT");
  }

  const generation = metadata.generation;

  if (
    typeof generation !== "string" ||
    !/^[1-9][0-9]*$/.test(generation)
  ) {
    throw new Error("INVALID_AVATAR_OBJECT");
  }

  const pinnedFile = getStorage()
    .bucket(bucket)
    .file(objectPath, {
      generation,
    });

  const stream = pinnedFile.createReadStream({
    validation: "crc32c",
  });

  const chunks: Buffer[] = [];
  let total = 0;

  try {
    for await (const chunk of stream) {
      const bytes = Buffer.isBuffer(chunk) ?
        chunk : Buffer.from(chunk);

      total += bytes.length;

      if (total > MAX_AVATAR_BYTES) {
        stream.destroy();
        throw new Error("INVALID_AVATAR_SIZE");
      }

      chunks.push(bytes);
    }
  } catch (error) {
    stream.destroy();
    throw error;
  }

  if (total === 0 || total !== size) {
    throw new Error("INVALID_AVATAR_SIZE");
  }

  return Buffer.concat(chunks, total);
}
