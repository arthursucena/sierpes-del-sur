import {randomUUID} from "node:crypto";
import {getFirestore, Timestamp} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

const MINIMUM_AGE_MS = 60 * 60 * 1000;
const LEASE_DURATION_MS = 5 * 60 * 1000;

export interface ClaimedAbandonedAvatarUpload {
  memberId: string;
  version: string;
  leaseToken: string;
}

export async function claimAbandonedAvatarUpload(
  version: string,
): Promise<ClaimedAbandonedAvatarUpload | null> {
  if (!/^[a-f0-9-]{36}$/.test(version)) {
    throw new Error("INVALID_AVATAR_VERSION");
  }

  const db = getFirestore();
  const ref = db.collection("avatarUploadIntents").doc(version);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists) {
      return null;
    }

    const status: unknown = snapshot.get("status");
    const existingLeaseUntil: unknown = snapshot.get("leaseUntil");

    if (status === "published" || status === "cleaned") {
      return null;
    }

    if (status === "cleaning") {
      if (
        !(existingLeaseUntil instanceof Timestamp) ||
        existingLeaseUntil.toMillis() > Date.now()
      ) {
        return null;
      }
    } else if (status !== "pending") {
      throw new Error("INVALID_AVATAR_UPLOAD_INTENT_STATUS");
    }

    const memberId: unknown = snapshot.get("memberId");
    const storedVersion: unknown = snapshot.get("version");
    const objectPath: unknown = snapshot.get("objectPath");
    const createdAt: unknown = snapshot.get("createdAt");

    if (
      typeof memberId !== "string" ||
      storedVersion !== version ||
      objectPath !== avatarObjectPath(memberId, version) ||
      !(createdAt instanceof Timestamp)
    ) {
      throw new Error("INVALID_AVATAR_UPLOAD_INTENT");
    }

    const age = Date.now() - createdAt.toMillis();

    if (age < MINIMUM_AGE_MS) {
      return null;
    }

    const avatarRef = db.collection("memberAvatars").doc(memberId);
    const avatarSnapshot = await transaction.get(avatarRef);

    if (avatarSnapshot.exists &&
        avatarSnapshot.get("version") === version) {
      return null;
    }

    const leaseToken = randomUUID();
    const now = Date.now();

    transaction.update(ref, {
      status: "cleaning",
      cleaningStartedAt: Timestamp.fromMillis(now),
      leaseToken,
      leaseUntil: Timestamp.fromMillis(now + LEASE_DURATION_MS),
    });

    return {memberId, version, leaseToken};
  });
}
