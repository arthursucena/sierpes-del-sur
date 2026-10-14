import {Timestamp} from "firebase-admin/firestore";
import {buildMemberActivity as parseActivity} from "../domain/parseMemberActivity";

/** Adapt trusted Admin SDK timestamps to the shared activity domain. */
export function buildMemberActivity(
  activityEventId: string,
  data: Record<string, unknown>,
) {
  if (!(data.occurredAt instanceof Timestamp)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }
  return parseActivity(activityEventId, {
    ...data, occurredAt: data.occurredAt.toDate().toISOString(),
  });
}
