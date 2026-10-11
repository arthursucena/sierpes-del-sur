import {randomUUID} from "node:crypto";
import {getFirestore, Timestamp} from "firebase-admin/firestore";
import {avatarObjectPath} from "./avatarRecord";

export interface ClaimedAvatarDeletionJob {
  memberId: string;
  version: string;
  generation: string;
  leaseToken: string;
}

const LEASE_DURATION_MS = 60_000;
const GENERATION_PATTERN = /^[1-9][0-9]*$/;

export async function claimAvatarDeletionJob(
  deletionJobId: string,
): Promise<ClaimedAvatarDeletionJob | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(deletionJobId)) {
    throw new Error("INVALID_AVATAR_DELETION_JOB_ID");
  }

  const db = getFirestore();
  const ref = db.collection("avatarDeletionJobs").doc(deletionJobId);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists) {
      return null;
    }

    const status: unknown = snapshot.get("status");

    if (
      status === "blocked_missing_generation" ||
      status === "completed"
    ) {
      return null;
    }

    if (status !== "pending" && status !== "processing") {
      throw new Error("INVALID_AVATAR_DELETION_JOB");
    }

    const memberId: unknown = snapshot.get("memberId");
    const version: unknown = snapshot.get("version");
    const generation: unknown = snapshot.get("generation");
    const leaseUntil: unknown = snapshot.get("leaseUntil");
    const attempts: unknown = snapshot.get("attempts");

    if (
      typeof memberId !== "string" ||
      typeof version !== "string" ||
      typeof generation !== "string" ||
      !GENERATION_PATTERN.test(generation) ||
      typeof attempts !== "number" ||
      !Number.isSafeInteger(attempts) ||
      attempts < 0
    ) {
      throw new Error("INVALID_AVATAR_DELETION_JOB");
    }

    try {
      avatarObjectPath(memberId, version);
    } catch {
      throw new Error("INVALID_AVATAR_DELETION_JOB");
    }

    const now = Date.now();

    if (status === "pending") {
      if (leaseUntil !== undefined) {
        throw new Error("INVALID_AVATAR_DELETION_JOB");
      }
    } else {
      const storedLeaseToken: unknown = snapshot.get("leaseToken");

      if (
        !(leaseUntil instanceof Timestamp) ||
        typeof storedLeaseToken !== "string" ||
        !storedLeaseToken
      ) {
        throw new Error("INVALID_AVATAR_DELETION_JOB");
      }

      if (leaseUntil.toMillis() > now) {
        return null;
      }
    }

    const leaseToken = randomUUID();

    transaction.update(ref, {
      status: "processing",
      leaseToken,
      leaseUntil: Timestamp.fromMillis(
        now + LEASE_DURATION_MS,
      ),
      attempts: attempts + 1,
    });

    return {memberId, version, generation, leaseToken};
  });
}
