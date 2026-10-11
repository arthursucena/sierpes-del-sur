import {Storage} from "@google-cloud/storage";

export function createAvatarUploadStorageClient(
  env: NodeJS.ProcessEnv = process.env,
): Storage {
  const emulatorHost = env.FIREBASE_STORAGE_EMULATOR_HOST;
  const isEmulated =
    env.FUNCTIONS_EMULATOR === "true" ||
    env.NODE_ENV === "development" ||
    env.NODE_ENV === "test";

  if (isEmulated && !emulatorHost) {
    throw new Error("STORAGE_EMULATOR_REQUIRED");
  }

  if (emulatorHost) {
    if (
      emulatorHost.includes("://") ||
      !/^[a-zA-Z0-9.-]+:[0-9]+$/.test(emulatorHost)
    ) {
      throw new Error("INVALID_STORAGE_EMULATOR_HOST");
    }
  }

  return new Storage({
    ...(emulatorHost ?
      {apiEndpoint: `http://${emulatorHost}`} :
      {}),
    retryOptions: {
      autoRetry: false,
    },
  });
}
