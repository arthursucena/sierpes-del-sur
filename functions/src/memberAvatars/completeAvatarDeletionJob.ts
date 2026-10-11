import {getFirestore, Timestamp} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

const GENERATION_PATTERN = /^[1-9][0-9]*$/;

export async function completeAvatarDeletionJob(
  deletionJobId: string,
  memberId: string,
  version: string,
  generation: string,
  leaseToken: string,
): Promise<void> {
  if (!/^[a-zA-Z0-9_-]+$/.test(deletionJobId)) {
    throw new Error("INVALID_AVATAR_DELETION_JOB_ID");
  }

  avatarObjectPath(memberId, version);

  if (!GENERATION_PATTERN.test(generation)) {
    throw new Error("INVALID_AVATAR_OBJECT_GENERATION");
  }

  if (typeof leaseToken !== "string" || !leaseToken) {
    throw new Error("INVALID_AVATAR_DELETION_LEASE_TOKEN");
  }

  const db = getFirestore();
  const ref = db.collection("avatarDeletionJobs").doc(deletionJobId);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists) {
      throw new Error("AVATAR_DELETION_JOB_NOT_FOUND");
    }

    if (
      snapshot.get("memberId") !== memberId ||
      snapshot.get("version") !== version ||
      snapshot.get("generation") !== generation
    ) {
      throw new Error("AVATAR_DELETION_JOB_MISMATCH");
    }

    if (
      snapshot.get("status") !== "processing" ||
      snapshot.get("leaseToken") !== leaseToken
    ) {
      throw new Error("AVATAR_DELETION_LEASE_MISMATCH");
    }

    const leaseUntil: unknown = snapshot.get("leaseUntil");

    if (
      !(leaseUntil instanceof Timestamp) ||
      leaseUntil.toMillis() <= Date.now()
    ) {
      throw new Error("AVATAR_DELETION_LEASE_EXPIRED");
    }

    transaction.update(ref, {
      status: "completed",
      completedAt: Timestamp.now(),
    });
  });
}
