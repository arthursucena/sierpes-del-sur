import {getFirestore} from "firebase-admin/firestore";
import {AvatarRecord, avatarObjectPath} from "./avatarRecord";

export class AvatarConflictError extends Error {
  constructor() {
    super("AVATAR_VERSION_CONFLICT");
  }
}

export async function publishAvatar(
  memberId: string,
  next: AvatarRecord,
  expectedVersion: string | null,
  uploadIntentVersion?: string,
): Promise<{
  previousVersion: string | null;
  deletionJobId: string | null;
}> {
  const ref = getFirestore()
    .collection("memberAvatars")
    .doc(memberId);

  const intentRef = uploadIntentVersion === undefined ?
    null :
    getFirestore().collection("avatarUploadIntents")
      .doc(uploadIntentVersion);

  if (intentRef !== null) {
    if (
      typeof next.generation !== "string" ||
      !/^[1-9][0-9]*$/.test(next.generation)
    ) {
      throw new Error("INVALID_AVATAR_OBJECT_GENERATION");
    }

    if (
      next.version !== uploadIntentVersion ||
      next.objectPath !== avatarObjectPath(memberId, uploadIntentVersion)
    ) {
      throw new Error("AVATAR_UPLOAD_INTENT_INVALID");
    }
  }

  return getFirestore().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const intentSnapshot = intentRef === null ?
      null : await transaction.get(intentRef);

    const currentVersion = snapshot.exists ?
      snapshot.get("version") : null;

    if (intentSnapshot !== null) {
      if (
        !intentSnapshot.exists ||
        intentSnapshot.get("memberId") !== memberId ||
        intentSnapshot.get("version") !== uploadIntentVersion ||
        intentSnapshot.get("objectPath") !== next.objectPath ||
        intentSnapshot.get("status") !== "pending"
      ) {
        throw new Error("AVATAR_UPLOAD_INTENT_INVALID");
      }
    }

    if (currentVersion !== expectedVersion) {
      throw new AvatarConflictError();
    }

    let deletionJobId: string | null = null;

    if (currentVersion !== null) {
      if (
        typeof currentVersion !== "string" ||
        !/^[a-f0-9-]{36}$/.test(currentVersion)
      ) {
        throw new Error("INVALID_AVATAR_RECORD");
      }

      const rawGeneration: unknown = snapshot.get("generation");

      if (
        rawGeneration !== undefined &&
        rawGeneration !== null &&
        (
          typeof rawGeneration !== "string" ||
          !/^[1-9][0-9]*$/.test(rawGeneration)
        )
      ) {
        throw new Error("INVALID_AVATAR_RECORD");
      }

      const hasGeneration = typeof rawGeneration === "string";

      const deletionRef = getFirestore()
        .collection("avatarDeletionJobs")
        .doc();

      deletionJobId = deletionRef.id;

      transaction.create(deletionRef, {
        memberId,
        ...(snapshot.get("provider") === "supabase" ? {provider: "supabase"} : {}),
        version: currentVersion,
        ...(hasGeneration ? {generation: rawGeneration} : {}),
        status: hasGeneration ?
          "pending" : "blocked_missing_generation",
        createdAt: new Date().toISOString(),
        attempts: 0,
      });
    }

    transaction.set(ref, next);

    if (intentRef !== null) {
      transaction.update(intentRef, {status: "published"});
    }

    return {
      previousVersion: currentVersion as string | null,
      deletionJobId,
    };
  });
}
