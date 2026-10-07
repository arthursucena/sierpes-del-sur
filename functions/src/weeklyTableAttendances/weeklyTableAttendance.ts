export type WeeklyTableAttendanceSource = "manual" | "rfid";

export interface WeeklyTableAttendanceSessionSnapshot {
  localDate: string;
  title: string;
  system: string;
  gameMasterName: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface WeeklyTableAttendance {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
  subjectSnapshot: WeeklyTableAttendanceSessionSnapshot;
}

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function requireIdentifier(
  value: string,
  errorCode: string,
): string {
  const normalized = value.trim();

  if (!normalized || normalized.includes("__")) {
    throw new Error(errorCode);
  }

  return normalized;
}

function requireText(
  value: string,
  errorCode: string,
): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error(errorCode);
  }

  return normalized;
}

function requireLocalDate(value: string): string {
  if (!LOCAL_DATE_PATTERN.test(value)) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT");
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT");
  }

  return value;
}

export function isWeeklyTableAttendanceSource(
  value: unknown,
): value is WeeklyTableAttendanceSource {
  return value === "manual" || value === "rfid";
}


export function buildWeeklyTableAttendanceSessionSnapshot(
  snapshot: WeeklyTableAttendanceSessionSnapshot,
): WeeklyTableAttendanceSessionSnapshot {
  const localDate = requireLocalDate(snapshot.localDate);
  const title = requireText(
    snapshot.title,
    "INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT",
  );
  const system = requireText(
    snapshot.system,
    "INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT",
  );
  const gameMasterName = requireText(
    snapshot.gameMasterName,
    "INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT",
  );

  if (!LOCAL_TIME_PATTERN.test(snapshot.startsAt)) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT");
  }

  const timeZone = requireText(
    snapshot.timeZone,
    "INVALID_WEEKLY_TABLE_ATTENDANCE_SNAPSHOT",
  );
  const locationName = snapshot.locationName?.trim();

  return {
    localDate,
    title,
    system,
    gameMasterName,
    startsAt: snapshot.startsAt,
    timeZone,
    ...(locationName ? {locationName} : {}),
  };
}

export function buildWeeklyTableAttendance(
  input: {
    sessionId: string;
    weeklyTableId: string;
    memberId: string;
    source: WeeklyTableAttendanceSource;
    subjectSnapshot: WeeklyTableAttendanceSessionSnapshot;
  },
): WeeklyTableAttendance {
  const sessionId = requireText(
    input.sessionId,
    "INVALID_WEEKLY_TABLE_SESSION_ID",
  );
  const weeklyTableId = requireIdentifier(
    input.weeklyTableId,
    "INVALID_WEEKLY_TABLE_ID",
  );
  const memberId = requireIdentifier(
    input.memberId,
    "INVALID_MEMBER_ID",
  );

  if (!isWeeklyTableAttendanceSource(input.source)) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_SOURCE");
  }

  return {
    sessionId,
    weeklyTableId,
    memberId,
    source: input.source,
    subjectSnapshot: buildWeeklyTableAttendanceSessionSnapshot(
      input.subjectSnapshot,
    ),
  };
}
