import {Firestore} from "firebase-admin/firestore";

import {
  type WeeklyTableAttendanceSource,
} from "./weeklyTableAttendance";
import {
  parseWeeklyTableAttendanceState,
} from "./weeklyTableAttendanceState";

export interface ListWeeklyTableSessionAttendancesServiceInput {
  adminUid: string;
  sessionId: string;
}

export interface WeeklyTableSessionAttendanceResult {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
}

export async function listWeeklyTableSessionAttendancesService(
  db: Firestore,
  input: ListWeeklyTableSessionAttendancesServiceInput,
): Promise<WeeklyTableSessionAttendanceResult[]> {
  const adminUid = input.adminUid.trim();
  const sessionId = input.sessionId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!sessionId) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION_ID");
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

  const sessionSnapshot = await db
    .collection("weeklyTableSessions")
    .doc(sessionId)
    .get();

  if (!sessionSnapshot.exists) {
    throw new Error("WEEKLY_TABLE_SESSION_NOT_FOUND");
  }

  const snapshot = await db
    .collection("weeklyTableSessions")
    .doc(sessionId)
    .collection("attendances")
    .get();

  return snapshot.docs.map((document) => {
    const attendance =
      parseWeeklyTableAttendanceState(document.data());

    if (
      attendance.sessionId !== sessionId ||
      document.id !== attendance.memberId
    ) {
      throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE");
    }

    return attendance;
  });
}
