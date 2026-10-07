import {
  FieldValue,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";

import type {
  MemberActivityEvent,
} from "./memberActivityEvent";

export interface WriteMemberActivityEventResult {
  activityEventId: string;
}

export function writeMemberActivityEvent(
  db: Firestore,
  transaction: Transaction,
  event: MemberActivityEvent,
): WriteMemberActivityEventResult {
  const activityEventRef = db.collection("memberActivityEvents").doc();

  transaction.create(activityEventRef, {
    ...event,
    occurredAt: FieldValue.serverTimestamp(),
  });

  return {
    activityEventId: activityEventRef.id,
  };
}
