import {
  nextAggregateRevision,
} from "../memberActivity/aggregateRevision";

export function nextWeeklyTableAttendanceRevision(
  revisionDocumentExists: boolean,
  storedRevision: unknown,
): number {
  if (!revisionDocumentExists) {
    return nextAggregateRevision(undefined);
  }

  if (
    typeof storedRevision !== "number" ||
    !Number.isSafeInteger(storedRevision) ||
    storedRevision < 1
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_REVISION");
  }

  return nextAggregateRevision(storedRevision);
}
