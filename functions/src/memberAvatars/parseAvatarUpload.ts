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

  const base64: unknown = value.base64;
  const mimeType: unknown = value.mimeType;
  const rawExpectedVersion: unknown = value.expectedVersion;
  if (
    rawExpectedVersion !== null &&
    typeof rawExpectedVersion !== "string"
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  const expectedVersion: string | null =
    typeof rawExpectedVersion === "string"
      ? rawExpectedVersion
      : null;

  if (
    typeof base64 !== "string" ||
    typeof mimeType !== "string" ||
    !(expectedVersion === null || typeof expectedVersion === "string")
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  if (
    base64.length === 0 ||
    base64.length > 7_000_000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
    base64.length % 4 !== 0
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  if (
    expectedVersion !== null &&
    !/^[a-f0-9-]{36}$/.test(expectedVersion)
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  const bytes = Buffer.from(base64, "base64");

  if (
    bytes.length === 0 ||
    bytes.toString("base64") !== base64
  ) {
    throw new Error("INVALID_AVATAR_REQUEST");
  }

  return {
    bytes,
    mimeType,
    expectedVersion,
  };
}
