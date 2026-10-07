import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  buildWeeklyTableSession,
  buildWeeklyTableSessionId,
  parseWeeklyTableSession,
  type WeeklyTableSession,
  type WeeklyTableSessionSource,
} from "./weeklyTableSession";

export interface CreateWeeklyTableSessionServiceInput {
  adminUid: string;
  weeklyTableId: string;
  localDate: string;
}

export interface CreateWeeklyTableSessionResult {
  session: WeeklyTableSession;
  created: boolean;
}

export async function createWeeklyTableSessionService(
  db: Firestore,
  input: CreateWeeklyTableSessionServiceInput,
): Promise<CreateWeeklyTableSessionResult> {
  const adminUid = input.adminUid.trim();
  const weeklyTableId = input.weeklyTableId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!weeklyTableId) {
    throw new Error("INVALID_WEEKLY_TABLE_ID");
  }

  const sessionId = buildWeeklyTableSessionId(
    weeklyTableId,
    input.localDate,
  );

  const accountRef = db.collection("accounts").doc(adminUid);
  const weeklyTableRef = db
    .collection("weeklyTables")
    .doc(weeklyTableId);
  const sessionRef = db
    .collection("weeklyTableSessions")
    .doc(sessionId);

  return db.runTransaction(async (transaction) => {
    const [
      accountSnapshot,
      weeklyTableSnapshot,
      sessionSnapshot,
    ] = await Promise.all([
      transaction.get(accountRef),
      transaction.get(weeklyTableRef),
      transaction.get(sessionRef),
    ]);

    if (!accountSnapshot.exists) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    if (accountSnapshot.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    if (!weeklyTableSnapshot.exists) {
      throw new Error("WEEKLY_TABLE_NOT_FOUND");
    }

    if (sessionSnapshot.exists) {
      const session = parseWeeklyTableSession(
        sessionId,
        sessionSnapshot.data(),
      );

      if (
        session.weeklyTableId !== weeklyTableId ||
        session.localDate !== input.localDate
      ) {
        throw new Error("INVALID_WEEKLY_TABLE_SESSION");
      }

      return {
        session,
        created: false,
      };
    }

    const weeklyTable = weeklyTableSnapshot.data();

    if (!weeklyTable) {
      throw new Error("INVALID_WEEKLY_TABLE");
    }

    const source: WeeklyTableSessionSource = {
      id: weeklyTableId,
      title: weeklyTable.title,
      system: weeklyTable.system,
      gameMasterName: weeklyTable.gameMasterName,
      weekday: weeklyTable.weekday,
      startsAt: weeklyTable.startsAt,
      timeZone: weeklyTable.timeZone,
      ...(weeklyTable.locationName !== undefined ?
        {locationName: weeklyTable.locationName} :
        {}),
    };

    const session = buildWeeklyTableSession(
      source,
      input.localDate,
    );

    transaction.create(sessionRef, {
      weeklyTableId: session.weeklyTableId,
      localDate: session.localDate,
      title: session.title,
      system: session.system,
      gameMasterName: session.gameMasterName,
      startsAt: session.startsAt,
      timeZone: session.timeZone,
      ...(session.locationName ?
        {locationName: session.locationName} :
        {}),
      status: session.status,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: adminUid,
    });

    return {
      session,
      created: true,
    };
  });
}
