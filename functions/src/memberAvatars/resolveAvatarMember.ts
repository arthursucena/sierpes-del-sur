import {Firestore} from "firebase-admin/firestore";

export async function resolveAvatarMember(
  db: Firestore,
  uid: string,
): Promise<string> {
  if (!uid.trim()) {
    throw new Error("UNAUTHENTICATED");
  }

  const account = await db.collection("accounts").doc(uid).get();

  if (!account.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  const role = account.get("role");
  const memberId = account.get("memberId");

  if (
    (role !== "member" && role !== "admin") ||
    typeof memberId !== "string" ||
    !memberId.trim()
  ) {
    throw new Error("MEMBER_IDENTITY_REQUIRED");
  }

  const member = await db.collection("members")
    .doc(memberId.trim()).get();

  if (!member.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  if (member.get("status") !== "active") {
    throw new Error("AVATAR_ACCESS_DENIED");
  }

  return memberId.trim();
}
