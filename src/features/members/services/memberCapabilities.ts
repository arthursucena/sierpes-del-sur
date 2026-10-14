/** Optional hosted avatar processing; profile text does not require Functions. */
export const avatarUploadsAvailable =
  (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') ||
  import.meta.env.VITE_MEMBER_FUNCTIONS_ENABLED === 'true';
