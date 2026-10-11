export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export type AvatarMimeType =
  "image/jpeg" | "image/png" | "image/webp";

export function validateAvatar(
  bytes: Buffer,
  mimeType: string,
): AvatarMimeType {
  if (!bytes.length || bytes.length > MAX_AVATAR_BYTES) {
    throw new Error("INVALID_AVATAR_SIZE");
  }

  const jpeg = bytes.length >= 3 &&
    bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const png = bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    );
  const webp = bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";

  const valid =
    (mimeType === "image/jpeg" && jpeg) ||
    (mimeType === "image/png" && png) ||
    (mimeType === "image/webp" && webp);

  if (!valid) {
    throw new Error("INVALID_AVATAR_FORMAT");
  }

  return mimeType as AvatarMimeType;
}
