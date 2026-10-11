import {getFirestore, Timestamp} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

export type AvatarUploadIntentStatus =
  "pending" | "published" | "cleaning" | "cleaned";

export interface AvatarUploadIntent {
  memberId: string;
  version: string;
  objectPath: string;
  status: AvatarUploadIntentStatus;
  createdAt: Timestamp;
}

export async function createAvatarUploadIntent(
  memberId: string,
  version: string,
): Promise<void> {
  const objectPath = avatarObjectPath(memberId, version);

  const intent: AvatarUploadIntent = {
    memberId,
    version,
    objectPath,
    status: "pending",
    createdAt: Timestamp.now(),
  };

  await getFirestore()
    .collection("avatarUploadIntents")
    .doc(version)
    .create(intent);
}
