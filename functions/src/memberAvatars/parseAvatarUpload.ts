export interface AvatarUploadInput {
  bytes: Buffer;
  mimeType: string;
  expectedVersion: string | null;
}

export function parseAvatarUpload(
  data: unknown,
): AvatarUploadInput {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  const value = data as Record<string, unknown>;
  const keys = Object.keys(value).sort();

  if (
    keys.join(",") !==
    "base64,expectedVersion,mimeType"
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  if (
    typeof value.base64 !== "string" ||
    typeof value.mimeType !== "string" ||
    !(
      value.expectedVersion === null ||
      typeof value.expectedVersion === "string"
    )
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  if (
    value.base64.length === 0 ||
    value.base64.length > 7_000_000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value.base64) ||
    value.base64.length % 4 !== 0
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  if (
    value.expectedVersion !== null &&
    !/^[a-f0-9-]{36}$/.test(value.expectedVersion)
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  const base64 = value.base64;
  const mimeType = value.mimeType;
  const expectedVersion = value.expectedVersion;

  if (
    typeof base64 !== "string" ||
    typeof mimeType !== "string" ||
    !(expectedVersion === null || typeof expectedVersion === "string")
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  const bytes = Buffer.from(base64, "base64");

  if (
    bytes.length === 0 ||
    bytes.toString("base64") !== value.base64
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  return {
    bytes,
    mimeType,
    expectedVersion,
  };
}
