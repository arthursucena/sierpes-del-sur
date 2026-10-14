import {getFirestore} from "firebase-admin/firestore";
import {claimAvatarDeletionJob} from "./claimAvatarDeletionJob";
import {deleteAvatarObject} from "./deleteAvatarObject";
import {completeAvatarDeletionJob} from "./completeAvatarDeletionJob";

export async function processAvatarDeletionJob(
  deletionJobId: string,
): Promise<"completed" | "skipped"> {
  if (process.env.STORAGE_PROVIDER === "supabase") {
    const candidate = await getFirestore().collection("avatarDeletionJobs").doc(deletionJobId).get();
    if (candidate.get("provider") !== "supabase") return "skipped";
  }
  const claim = await claimAvatarDeletionJob(deletionJobId);

  if (!claim) {
    return "skipped";
  }

  const {memberId, version, generation, leaseToken} = claim;

  const current = await getFirestore()
    .collection("memberAvatars")
    .doc(memberId)
    .get();

  if (current.exists && current.get("version") === version) {
    throw new Error("AVATAR_DELETION_TARGET_IS_CURRENT");
  }

  await deleteAvatarObject(memberId, version, generation);

  await completeAvatarDeletionJob(
    deletionJobId,
    memberId,
    version,
    generation,
    leaseToken,
  );

  return "completed";
}
