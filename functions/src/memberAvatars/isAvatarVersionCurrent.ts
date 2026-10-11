import {getFirestore} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

export async function isAvatarVersionCurrent(
  memberId: string,
  version: string,
): Promise<boolean> {
  avatarObjectPath(memberId, version);

  const snapshot = await getFirestore()
    .collection("memberAvatars")
    .doc(memberId)
    .get();

  if (!snapshot.exists) {
    return false;
  }

  return snapshot.get("version") === version;
}
