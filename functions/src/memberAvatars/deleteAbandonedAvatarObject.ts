import {createExternalStorage} from "../storage/externalStorage";
import {getStorage} from "firebase-admin/storage";
import {avatarObjectPath} from "./avatarRecord";
import {getAvatarStorageConfig} from "./avatarStorageConfig";

export async function deleteAbandonedAvatarObject(
  memberId: string,
  version: string,
  generation: string,
): Promise<void> {
  const objectPath = avatarObjectPath(memberId, version);

  if (!/^[1-9][0-9]*$/.test(generation)) {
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
