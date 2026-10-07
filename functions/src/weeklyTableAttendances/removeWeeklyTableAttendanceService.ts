import {Firestore} from "firebase-admin/firestore";

import {
  buildWeeklyTableAttendanceActivityEvent,
} from "../memberActivity/memberActivityEvent";
import {
  writeMemberActivityEvent,
} from "../memberActivity/writeMemberActivityEvent";
import {
  parseWeeklyTableSession,
} from "../weeklyTableSessions/weeklyTableSession";
import {
  buildWeeklyTableAttendanceSessionSnapshot,
  isWeeklyTableAttendanceSource,
  type WeeklyTableAttendanceSource,
} from "./weeklyTableAttendance";
import {
  nextWeeklyTableAttendanceRevision,
} from "./weeklyTableAttendanceRevision";

export interface RemoveWeeklyTableAttendanceServiceInput {
  adminUid: string;
  sessionId: string;
  memberId: string;
}

export interface RemoveWeeklyTableAttendanceResult {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  deleted: true;
}

export async function removeWeeklyTableAttendanceService(
  db: Firestore,
  input: RemoveWeeklyTableAttendanceServiceInput,
): Promise<RemoveWeeklyTableAttendanceResult> {
  const adminUid = input.adminUid.trim();
  const sessionId = input.sessionId.trim();
  const memberId = input.memberId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!sessionId) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION_ID");
  }

  if (!memberId) {
    throw new Error("INVALID_MEMBER_ID");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const memberRef = db.collection("members").doc(memberId);
  const sessionRef = db
    .collection("weeklyTableSessions")
    .doc(sessionId);
  const attendanceRef = sessionRef
    .collection("attendances")
    .doc(memberId);
  const revisionRef = sessionRef
    .collection("attendanceRevisions")
    .doc(memberId);

  return db.runTransaction(async (transaction) => {
    const [
      accountSnapshot,
      memberSnapshot,
      sessionSnapshot,
      attendanceSnapshot,
      revisionSnapshot,
    ] = await Promise.all([
      transaction.get(accountRef),
      transaction.get(memberRef),
      transaction.get(sessionRef),
      transaction.get(attendanceRef),
      transaction.get(revisionRef),
    ]);

    if (!accountSnapshot.exists) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    if (accountSnapshot.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    if (!memberSnapshot.exists) {
      throw new Error("MEMBER_NOT_FOUND");
    }

    if (!sessionSnapshot.exists) {
      throw new Error("WEEKLY_TABLE_SESSION_NOT_FOUND");
    }

    const session = parseWeeklyTableSession(
      sessionId,
      sessionSnapshot.data(),
    );

    if (!attendanceSnapshot.exists) {
      throw new Error("WEEKLY_TABLE_ATTENDANCE_NOT_FOUND");
    }

    const storedSessionId = attendanceSnapshot.get("sessionId");
    const storedWeeklyTableId =
      attendanceSnapshot.get("weeklyTableId");
    const storedMemberId = attendanceSnapshot.get("memberId");
    const storedSource = attendanceSnapshot.get("source");

    if (
      storedSessionId !== session.id ||
      storedWeeklyTableId !== session.weeklyTableId ||
      storedMemberId !== memberId ||
      !isWeeklyTableAttendanceSource(storedSource)
    ) {
      throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE");
    }

    const source: WeeklyTableAttendanceSource = storedSource;

    const aggregateRevision =
      nextWeeklyTableAttendanceRevision(
        revisionSnapshot.exists,
        revisionSnapshot.exists ?
          revisionSnapshot.get("revision") :
          undefined,
      );

    const subjectSnapshot =
      buildWeeklyTableAttendanceSessionSnapshot({
        localDate: session.localDate,
        title: session.title,
        system: session.system,
        gameMasterName: session.gameMasterName,
        startsAt: session.startsAt,
        timeZone: session.timeZone,
        ...(session.locationName ?
          {locationName: session.locationName} :
          {}),
      });

    transaction.set(revisionRef, {
      revision: aggregateRevision,
    });

    transaction.delete(attendanceRef);

    writeMemberActivityEvent(
      db,
      transaction,
      buildWeeklyTableAttendanceActivityEvent({
        kind: "weekly-table-attendance",
        action: "removed",
        memberId,
        weeklyTableId: session.weeklyTableId,
        sessionId: session.id,
        aggregateRevision,
        source,
        actorUid: adminUid,
        subjectSnapshot,
      }),
    );

    return {
      sessionId: session.id,
      weeklyTableId: session.weeklyTableId,
      memberId,
      deleted: true,
    };
  });
}
