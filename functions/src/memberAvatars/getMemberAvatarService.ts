import {Firestore} from "firebase-admin/firestore";
import {authorizeAvatarRead} from "./authorizeAvatarRead";
import {readAvatarObject} from "./readAvatarObject";

export interface GetMemberAvatarInput {
  uid: string;
  memberId: string;
}

export interface MemberAvatarResult {
  contentType: "image/webp";
  base64: string;
  version: string;
}

export async function getMemberAvatarService(
  db: Firestore,
  input: GetMemberAvatarInput,
): Promise<MemberAvatarResult | null> {
  await authorizeAvatarRead(db, input.uid, input.memberId);

  const snapshot = await db.collection("memberAvatars")
    .doc(input.memberId)
    .get();

  if (!snapshot.exists) {
    return null;
  }

  if (process.env.STORAGE_PROVIDER === "supabase" && snapshot.get("provider") !== "supabase") {
    throw new Error("STORAGE_MIGRATION_REQUIRED");
  }
  const version = snapshot.get("version");
  const objectPath = snapshot.get("objectPath");
  const contentType = snapshot.get("contentType");

  if (
    typeof version !== "string" ||
    typeof objectPath !== "string" ||
    contentType !== "image/webp"
  ) {
    throw new Error("INVALID_AVATAR_RECORD");
  }

  const image = await readAvatarObject(
    input.memberId,
    version,
    objectPath,
  );

  return {
    contentType: "image/webp",
    base64: image.toString("base64"),
    version,
  };
}
