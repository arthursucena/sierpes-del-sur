import {getFirestore} from "firebase-admin/firestore";
import {processAvatarDeletionJob} from "./processAvatarDeletionJob";

const MAX_JOBS_PER_RUN = 20;

export interface AvatarDeletionBatchResult {
  scanned: number;
  completed: number;
  skipped: number;
  failed: number;
}

export async function processPendingAvatarDeletions():
  Promise<AvatarDeletionBatchResult> {
  const snapshot = await getFirestore()
    .collection("avatarDeletionJobs")
    .orderBy("createdAt")
    .limit(MAX_JOBS_PER_RUN)
    .get();

  const result: AvatarDeletionBatchResult = {
    scanned: snapshot.size,
    completed: 0,
    skipped: 0,
    failed: 0,
  };

  for (const document of snapshot.docs) {
    try {
      const outcome = await processAvatarDeletionJob(document.id);

      if (outcome === "completed") {
        result.completed += 1;
      } else {
        result.skipped += 1;
      }
    } catch (error) {
      result.failed += 1;
      console.error("AVATAR_DELETION_JOB_FAILED", {
        jobId: document.id,
        error,
      });
    }
  }

  return result;
}
