export function getAvatarStorageConfig(
  env: NodeJS.ProcessEnv = process.env,
): {bucket: string} {
  const bucket = env.AVATAR_STORAGE_BUCKET?.trim();

  if (!bucket) {
    throw new Error("AVATAR_BUCKET_NOT_CONFIGURED");
  }

  if (
    (env.FUNCTIONS_EMULATOR === "true" || env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    !env.FIREBASE_STORAGE_EMULATOR_HOST
  ) {
    throw new Error("STORAGE_EMULATOR_REQUIRED");
  }

  return {bucket};
}
