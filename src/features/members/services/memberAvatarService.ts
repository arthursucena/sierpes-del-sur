import { uploadFile } from '../../../services/storageUpload';
import { httpsCallable } from '../../../services/firebase/callable';
import { firebaseFunctions } from '../../../services/firebase/functions';

export interface MemberAvatar {
  contentType: 'image/webp';
  base64: string;
  version: string;
}

const getCallable = httpsCallable<{ memberId: string }, unknown>(firebaseFunctions, 'getMemberAvatar');
const uploadCallable = httpsCallable<{
  uploadId: string;
  expectedVersion: string | null;
}, unknown>(firebaseFunctions, 'uploadMyAvatar');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function getMemberAvatar(memberId: string): Promise<MemberAvatar | null> {
  const { data } = await getCallable({ memberId });
  if (data === null) return null;
  if (!isRecord(data) || data.contentType !== 'image/webp' ||
      typeof data.base64 !== 'string' || typeof data.version !== 'string' ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(data.base64) ||
      !/^[a-f0-9-]{36}$/.test(data.version)) {
    throw new Error('Invalid avatar response');
  }
  return { contentType: 'image/webp', base64: data.base64, version: data.version };
}

export async function uploadMyAvatar(
  base64: string,
  mimeType: string,
  expectedVersion: string | null,
): Promise<string> {
  const decoded = atob(base64);
  const bytes = Uint8Array.from(decoded, char => char.charCodeAt(0));
  const uploadId = await uploadFile(new Blob([bytes], {type: mimeType}), 'avatar');
  const { data } = await uploadCallable({ uploadId, expectedVersion });
  if (!isRecord(data) || typeof data.version !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(data.version)) {
    throw new Error('Invalid upload response');
  }
  return data.version;
}
