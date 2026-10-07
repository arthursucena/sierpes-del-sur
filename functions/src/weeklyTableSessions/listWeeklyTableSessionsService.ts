import {Firestore} from "firebase-admin/firestore";

import {
  parseWeeklyTableSession,
  type WeeklyTableSession,
} from "./weeklyTableSession";

export interface ListWeeklyTableSessionsServiceInput {
  adminUid: string;
}

export async function listWeeklyTableSessionsService(
  db: Firestore,
  input: ListWeeklyTableSessionsServiceInput,
): Promise<WeeklyTableSession[]> {
  const adminUid = input.adminUid.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  const accountSnapshot = await db
    .collection("accounts")
    .doc(adminUid)
    .get();

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  if (accountSnapshot.get("role") !== "admin") {
    throw new Error("ADMIN_REQUIRED");
  }

  const snapshot = await db
    .collection("weeklyTableSessions")
    .get();

  return snapshot.docs
    .map((document) =>
      parseWeeklyTableSession(document.id, document.data()),
    )
    .sort((left, right) => {
      const dateComparison = left.localDate.localeCompare(right.localDate);

      if (dateComparison !== 0) {
        return dateComparison;
      }

      return left.id.localeCompare(right.id);
    });
}
