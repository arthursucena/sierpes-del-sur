import {createExternalStorage} from "../storage/externalStorage";
import {randomUUID} from "node:crypto";
import {createAvatarUploadStorageClient} from "./avatarUploadStorageClient";
import {avatarObjectPath} from "./avatarRecord";
import {getAvatarStorageConfig} from "./avatarStorageConfig";

export async function saveAvatarObject(
  memberId: string,
  image: Buffer,
  version: string = randomUUID(),
): Promise<{objectPath: string; version: string; generation: string}> {
  const objectPath = avatarObjectPath(memberId, version);
  if (process.env.STORAGE_PROVIDER === "supabase") {
    const metadata = await createExternalStorage().upload(objectPath, image, "image/webp");
    return {objectPath, version, generation: metadata.generation};
  }
  const {bucket} = getAvatarStorageConfig();

  const file = createAvatarUploadStorageClient().bucket(bucket).file(objectPath);

  await file.save(image, {
    resumable: false,
    timeout: 30000,
    validation: "crc32c",
    metadata: {
      contentType: "image/webp",
      cacheControl: "private, no-store",
    },
    preconditionOpts: {
      ifGenerationMatch: 0,
    },
  });

  const [metadata] = await file.getMetadata();
  const rawGeneration = metadata.generation;
  const generation = String(rawGeneration ?? "");

  if (!/^[1-9][0-9]*$/.test(generation)) {
    throw new Error("INVALID_AVATAR_OBJECT_GENERATION");
  }

  return {objectPath, version, generation};
}
