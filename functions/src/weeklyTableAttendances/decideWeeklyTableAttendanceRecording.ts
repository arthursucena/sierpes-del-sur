import type {
  WeeklyTableAttendanceSource,
} from "./weeklyTableAttendance";

export interface ExistingWeeklyTableAttendance {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
}

export type WeeklyTableAttendanceRecordingDecision =
  | {
      action: "create";
    }
  | {
      action: "reuse";
      attendance: ExistingWeeklyTableAttendance;
    };

export function decideWeeklyTableAttendanceRecording(
  existing: ExistingWeeklyTableAttendance | null,
): WeeklyTableAttendanceRecordingDecision {
  if (!existing) {
    return {action: "create"};
  }

  return {
    action: "reuse",
    attendance: existing,
  };
}
