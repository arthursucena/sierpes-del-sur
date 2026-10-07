import {
  FieldValue,
  Firestore,
} from "firebase-admin/firestore";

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
  decideWeeklyTableAttendanceRecording,
  type ExistingWeeklyTableAttendance,
} from "./decideWeeklyTableAttendanceRecording";
import {
  buildWeeklyTableAttendance,
  buildWeeklyTableAttendanceSessionSnapshot,
  isWeeklyTableAttendanceSource,
  type WeeklyTableAttendance,
  type WeeklyTableAttendanceSource,
} from "./weeklyTableAttendance";
import {
  nextWeeklyTableAttendanceRevision,
} from "./weeklyTableAttendanceRevision";

export interface RecordWeeklyTableAttendanceServiceInput {
  adminUid: string;
  sessionId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
}

export interface RecordWeeklyTableAttendanceResult {
  attendance: WeeklyTableAttendance;
  created: boolean;
}

export async function recordWeeklyTableAttendanceService(
  db: Firestore,
  input: RecordWeeklyTableAttendanceServiceInput,
): Promise<RecordWeeklyTableAttendanceResult> {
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

  if (!isWeeklyTableAttendanceSource(input.source)) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_SOURCE");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const memberRef = db.collection("members").doc(memberId);
  const sessionRef = db
    .collection("weeklyTableSessions")
    .doc(sessionId);

  const attendanceRef = db
    .collection("weeklyTableSessions")
    .doc(sessionId)
    .collection("attendances")
    .doc(memberId);

  const revisionRef = db
    .collection("weeklyTableSessions")
    .doc(sessionId)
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

    if (session.status !== "scheduled") {
      throw new Error("WEEKLY_TABLE_SESSION_CANCELLED");
    }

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

    let existing: ExistingWeeklyTableAttendance | null = null;

    if (attendanceSnapshot.exists) {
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

      existing = {
        sessionId: storedSessionId,
        weeklyTableId: storedWeeklyTableId,
        memberId: storedMemberId,
        source: storedSource,
      };
    }

    const decision =
      decideWeeklyTableAttendanceRecording(existing);

    if (decision.action === "reuse") {
      return {
        attendance: buildWeeklyTableAttendance({
          sessionId: decision.attendance.sessionId,
          weeklyTableId: decision.attendance.weeklyTableId,
          memberId: decision.attendance.memberId,
          source: decision.attendance.source,
          subjectSnapshot,
        }),
        created: false,
      };
    }

    const aggregateRevision =
      nextWeeklyTableAttendanceRevision(
        revisionSnapshot.exists,
        revisionSnapshot.exists ?
          revisionSnapshot.get("revision") :
          undefined,
      );

    const attendance = buildWeeklyTableAttendance({
      sessionId: session.id,
      weeklyTableId: session.weeklyTableId,
      memberId,
      source: input.source,
      subjectSnapshot,
    });

    transaction.create(attendanceRef, {
      sessionId: attendance.sessionId,
      weeklyTableId: attendance.weeklyTableId,
      memberId: attendance.memberId,
      source: attendance.source,
      recordedAt: FieldValue.serverTimestamp(),
      recordedBy: adminUid,
    });

    transaction.set(revisionRef, {
      revision: aggregateRevision,
    });

    writeMemberActivityEvent(
      db,
      transaction,
      buildWeeklyTableAttendanceActivityEvent({
        kind: "weekly-table-attendance",
        action: "recorded",
        memberId: attendance.memberId,
        weeklyTableId: attendance.weeklyTableId,
        sessionId: attendance.sessionId,
        aggregateRevision,
        source: attendance.source,
        actorUid: adminUid,
        subjectSnapshot: attendance.subjectSnapshot,
      }),
    );

    return {
      attendance,
      created: true,
    };
  });
}
