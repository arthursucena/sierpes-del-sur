import {Firestore} from "firebase-admin/firestore";

import {
  projectMemberLegajo,
  type MemberLegajoProjection,
} from "../memberLegajo/projectMemberLegajo";
import {buildMemberActivity} from "./parseMemberActivity";

/**
 * Reads and causally projects the immutable activity facts for one member.
 *
 * @param {Firestore} db Trusted Admin Firestore instance.
 * @param {string} memberId Canonical member ID.
 * @return {Promise<MemberLegajoProjection>} Resolved causal projection.
 */
export async function readMemberActivityProjection(
  db: Firestore,
  memberId: string,
): Promise<MemberLegajoProjection> {
  const activitySnapshot = await db
    .collection("memberActivityEvents")
    .where("memberId", "==", memberId)
    .get();

  const activities = activitySnapshot.docs.map((document) => {
    const data = document.data();

    if (data.memberId !== memberId) {
      throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
    }

    return buildMemberActivity(document.id, data);
  });

  try {
    return projectMemberLegajo(activities);
  } catch (error) {
    if (
      error instanceof Error &&
      (
        error.message === "INVALID_EVENT_PARTICIPATION_TRANSITION" ||
        error.message === "INVALID_WEEKLY_TABLE_TRANSITION" ||
        error.message ===
          "INVALID_WEEKLY_TABLE_ATTENDANCE_TRANSITION" ||
        error.message === "INVALID_AGGREGATE_REVISION_SEQUENCE"
      )
    ) {
      const mappedError: Error & {cause?: unknown} = new Error(
        "INVALID_MEMBER_ACTIVITY_DATA",
      );

      mappedError.cause = error;
      throw mappedError;
    }

    throw error;
  }
}
