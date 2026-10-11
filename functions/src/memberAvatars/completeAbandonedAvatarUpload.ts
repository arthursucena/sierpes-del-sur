import {getFirestore, Timestamp} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

export async function completeAbandonedAvatarUpload(
  memberId: string,
  version: string,
  leaseToken: string,
): Promise<void> {
  avatarObjectPath(memberId, version);

  if (!/^[a-f0-9-]{36}$/.test(leaseToken)) {
    throw new Error("INVALID_AVATAR_CLEANUP_TOKEN");
  }

  const db = getFirestore();
  const ref = db.collection("avatarUploadIntents").doc(version);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (
      !snapshot.exists ||
      snapshot.get("memberId") !== memberId ||
      snapshot.get("version") !== version ||
      snapshot.get("objectPath") !==
        avatarObjectPath(memberId, version) ||
      snapshot.get("status") !== "cleaning" ||
      snapshot.get("leaseToken") !== leaseToken
    ) {
      throw new Error("AVATAR_CLEANUP_LEASE_MISMATCH");
    }

    const leaseUntil: unknown = snapshot.get("leaseUntil");

    if (
      !(leaseUntil instanceof Timestamp) ||
      leaseUntil.toMillis() <= Date.now()
    ) {
      throw new Error("AVATAR_CLEANUP_LEASE_EXPIRED");
    }

    transaction.update(ref, {
      status: "cleaned",
      cleanedAt: Timestamp.now(),
    });
  });
}
