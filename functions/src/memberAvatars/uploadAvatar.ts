import {randomUUID} from "node:crypto";
import {processAvatar} from "./processAvatar";
import {createAvatarUploadIntent} from "./createAvatarUploadIntent";
import {saveAvatarObject} from "./saveAvatarObject";
import {publishAvatar} from "./publishAvatar";

export async function uploadAvatar(
  memberId: string,
  bytes: Buffer,
  mimeType: string,
  expectedVersion: string | null,
): Promise<{version: string; objectPath: string}> {
  const processed = await processAvatar(bytes, mimeType);
  const version = randomUUID();
  await createAvatarUploadIntent(memberId, version);
  const saved = await saveAvatarObject(memberId, processed, version);

  try {
    await publishAvatar(memberId, {
      ...saved,
      contentType: "image/webp",
    }, expectedVersion, version);
  } catch (error) {
    // Publication may have committed even if its response was lost.
    // Preserve the object and its durable intent for reconciliation.
    console.error("AVATAR_PUBLICATION_UNCERTAIN", {
      memberId,
      version,
      error,
    });
    throw error;
  }

  return saved;
}
