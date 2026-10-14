export interface AvatarRecord {
  objectPath: string;
  version: string;
  contentType: "image/webp";
  generation?: string;
  provider?: "supabase";
}

export function avatarObjectPath(
  memberId: string,
  version: string,
): string {
  if (
    !/^[a-zA-Z0-9_-]+$/.test(memberId) ||
    !/^[a-f0-9-]{36}$/.test(version)
  ) {
    throw new Error("INVALID_AVATAR_PATH");
  }

  return `member-avatars/${memberId}/${version}.webp`;
}
