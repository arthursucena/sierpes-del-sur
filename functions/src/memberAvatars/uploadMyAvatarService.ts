import {Firestore} from "firebase-admin/firestore";
import {resolveAvatarMember} from "./resolveAvatarMember";
import {parseAvatarUpload} from "./parseAvatarUpload";
import {uploadAvatar} from "./uploadAvatar";

export interface UploadMyAvatarInput {
  uid: string;
  data: unknown;
}

export interface UploadMyAvatarResult {
  version: string;
}

export async function uploadMyAvatarService(
  db: Firestore,
  input: UploadMyAvatarInput,
): Promise<UploadMyAvatarResult> {
  const memberId = await resolveAvatarMember(db, input.uid);
  const parsed = parseAvatarUpload(input.data);

  const result = await uploadAvatar(
    memberId,
    parsed.bytes,
    parsed.mimeType,
    parsed.expectedVersion,
  );

  return {version: result.version};
}
