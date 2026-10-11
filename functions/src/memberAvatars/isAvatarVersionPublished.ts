import {getFirestore} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

export async function isAvatarVersionPublished(
  memberId: string,
  version: string,
): Promise<boolean> {
  avatarObjectPath(memberId, version);

  const snapshot = await getFirestore()
    .collection("memberAvatars")
    .doc(memberId)
    .get();

  return snapshot.exists && snapshot.get("version") === version;
}
