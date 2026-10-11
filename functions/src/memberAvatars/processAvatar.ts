import sharp from "sharp";

import {validateAvatar} from "./validateAvatar";

export async function processAvatar(
  bytes: Buffer,
  mimeType: string,
): Promise<Buffer> {
  validateAvatar(bytes, mimeType);

  try {
    return await sharp(bytes, {
      failOn: "error",
      limitInputPixels: 25_000_000,
    })
      .rotate()
      .resize(512, 512, {
        fit: "cover",
        position: "attention",
        withoutEnlargement: true,
      })
      .webp({quality: 82, effort: 4})
      .toBuffer();
  } catch {
    throw new Error("INVALID_AVATAR_IMAGE");
  }
}
