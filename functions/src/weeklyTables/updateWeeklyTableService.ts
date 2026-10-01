import {FieldValue, Firestore} from "firebase-admin/firestore";

import {
  validateWeeklyTableUpdate,
  WeeklyTableUpdate,
} from "./updateWeeklyTable";

export interface UpdateWeeklyTableInput {
  weeklyTableId: string;
  adminUid: string;
  update: WeeklyTableUpdate;
}

export interface UpdateWeeklyTableResult {
  weeklyTableId: string;
  changed: true;
}

/**
 * Updates a weekly table through a trusted administrative transaction.
 *
 * Administrative authority and confirmedCount are read from trusted
 * Firestore state. The client cannot lower capacity below confirmed seats
 * or modify the confirmed-seat aggregate.
 *
 * @param {Firestore} db Firestore Admin instance.
 * @param {UpdateWeeklyTableInput} input Trusted administrative update.
 * @return {Promise<UpdateWeeklyTableResult>} Update result.
 */
export async function updateWeeklyTableService(
  db: Firestore,
  input: UpdateWeeklyTableInput,
): Promise<UpdateWeeklyTableResult> {
  const weeklyTableId = input.weeklyTableId.trim();
  const adminUid = input.adminUid.trim();

  if (!weeklyTableId) {
    throw new Error("INVALID_WEEKLY_TABLE_ID");
  }

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const weeklyTableRef = db
    .collection("weeklyTables")
    .doc(weeklyTableId);

  return db.runTransaction(async (transaction) => {
    const accountSnapshot = await transaction.get(accountRef);

    if (!accountSnapshot.exists) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    if (accountSnapshot.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    const weeklyTableSnapshot = await transaction.get(weeklyTableRef);

    if (!weeklyTableSnapshot.exists) {
      throw new Error("WEEKLY_TABLE_NOT_FOUND");
    }

    const confirmedCountValue =
      weeklyTableSnapshot.get("confirmedCount");

    const confirmedCount =
      confirmedCountValue === undefined ? 0 : confirmedCountValue;

    const update = validateWeeklyTableUpdate(
      input.update,
      {confirmedCount},
    );

    transaction.update(weeklyTableRef, {
      ...update,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      weeklyTableId,
      changed: true,
    };
  });
}
