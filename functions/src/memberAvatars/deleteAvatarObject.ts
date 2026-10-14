import {createExternalStorage} from "../storage/externalStorage";
import {getStorage} from "firebase-admin/storage";
import {avatarObjectPath} from "./avatarRecord";
import {getAvatarStorageConfig} from "./avatarStorageConfig";

const GENERATION_PATTERN = /^[1-9][0-9]*$/;

export async function deleteAvatarObject(
  memberId: string,
  version: string,
  generation: string,
): Promise<void> {
  const objectPath = avatarObjectPath(memberId, version);

  if (
    typeof generation !== "string" ||
    !GENERATION_PATTERN.test(generation)
  ) {
    throw new Error("INVALID_AVATAR_OBJECT_GENERATION");
  }

  if (process.env.STORAGE_PROVIDER === "supabase") {
    await createExternalStorage().remove(objectPath, generation);
    return;
  }
  const {bucket} = getAvatarStorageConfig();

  await getStorage()
    .bucket(bucket)
    .file(objectPath, {
      preconditionOpts: {
        ifGenerationMatch: generation,
      },
    })
    .delete({ignoreNotFound: true});
}
