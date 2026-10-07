import {
  isWeeklyTableAttendanceSource,
  type WeeklyTableAttendanceSource,
} from "./weeklyTableAttendance";

export interface WeeklyTableAttendanceState {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
}

export function parseWeeklyTableAttendanceState(
  data: unknown,
): WeeklyTableAttendanceState {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE");
  }

  const record = data as Record<string, unknown>;
  const sessionId = record.sessionId;
  const weeklyTableId = record.weeklyTableId;
  const memberId = record.memberId;
  const source = record.source;

  if (
    typeof sessionId !== "string" ||
    !sessionId.trim() ||
    typeof weeklyTableId !== "string" ||
    !weeklyTableId.trim() ||
    weeklyTableId.includes("__") ||
    typeof memberId !== "string" ||
    !memberId.trim() ||
    !isWeeklyTableAttendanceSource(source)
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE");
  }

  return {
    sessionId: sessionId.trim(),
    weeklyTableId: weeklyTableId.trim(),
    memberId: memberId.trim(),
    source,
  };
}
