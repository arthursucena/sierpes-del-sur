import { applicationDefault, cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export class ServerConfigurationError extends Error {}

export function getAdminApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new ServerConfigurationError('FIREBASE_PROJECT_ID_NOT_CONFIGURED');
  if (process.env.VERCEL && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
    throw new ServerConfigurationError('EMULATORS_NOT_ALLOWED_ON_VERCEL');
  }
  if (getApps().some(app => app.name === '[DEFAULT]')) {
    const app = getApp();
    if (app.options.projectId !== projectId) throw new ServerConfigurationError('FIREBASE_PROJECT_MISMATCH');
    return app;
  }
  let credential;
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccount) {
    try {
      const account = JSON.parse(serviceAccount);
      if (account.project_id !== projectId || typeof account.client_email !== 'string' ||
          typeof account.private_key !== 'string') throw new Error('Invalid service account');
      credential = cert(account);
    } catch { throw new ServerConfigurationError('INVALID_FIREBASE_SERVICE_ACCOUNT'); }
  } else {
    if (process.env.VERCEL) throw new ServerConfigurationError('FIREBASE_CREDENTIALS_NOT_CONFIGURED');
    credential = applicationDefault();
  }
  return initializeApp({ credential, projectId });
}
export function getAdminAuth() { return getAuth(getAdminApp()); }
export function getAdminFirestore() { return getFirestore(getAdminApp()); }
