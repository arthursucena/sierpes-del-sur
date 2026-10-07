export interface WeeklyTableSessionSource {
  id: string;
  title: string;
  system: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface WeeklyTableSession {
  id: string;
  weeklyTableId: string;
  localDate: string;
  title: string;
  system: string;
  gameMasterName: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
  status: "scheduled" | "cancelled";
}

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function requireText(value: string, errorCode: string): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error(errorCode);
  }

  return normalized;
}

export function requireLocalDate(value: string): string {
  if (!LOCAL_DATE_PATTERN.test(value)) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION_DATE");
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION_DATE");
  }

  return value;
}

export function getIsoWeekdayForLocalDate(localDate: string): number {
  const validDate = requireLocalDate(localDate);
  const [year, month, day] = validDate.split("-").map(Number);
  const utcWeekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return utcWeekday === 0 ? 7 : utcWeekday;
}

export function buildWeeklyTableSessionId(
  weeklyTableId: string,
  localDate: string,
): string {
  const normalizedTableId = requireText(
    weeklyTableId,
    "INVALID_WEEKLY_TABLE_ID",
  );
  const validDate = requireLocalDate(localDate);

  if (normalizedTableId.includes("__")) {
    throw new Error("INVALID_WEEKLY_TABLE_ID");
  }

  return `${normalizedTableId}__${validDate}`;
}

export function buildWeeklyTableSession(
  weeklyTable: WeeklyTableSessionSource,
  localDate: string,
): WeeklyTableSession {
  const validDate = requireLocalDate(localDate);

  if (
    !Number.isInteger(weeklyTable.weekday) ||
    weeklyTable.weekday < 1 ||
    weeklyTable.weekday > 7
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_WEEKDAY");
  }

  if (getIsoWeekdayForLocalDate(validDate) !== weeklyTable.weekday) {
    throw new Error("WEEKLY_TABLE_SESSION_DATE_MISMATCH");
  }

  if (!LOCAL_TIME_PATTERN.test(weeklyTable.startsAt)) {
    throw new Error("INVALID_WEEKLY_TABLE_START_TIME");
  }

  const weeklyTableId = requireText(
    weeklyTable.id,
    "INVALID_WEEKLY_TABLE_ID",
  );
  const title = requireText(
    weeklyTable.title,
    "INVALID_WEEKLY_TABLE_TITLE",
  );
  const system = requireText(
    weeklyTable.system,
    "INVALID_WEEKLY_TABLE_SYSTEM",
  );
  const gameMasterName = requireText(
    weeklyTable.gameMasterName,
    "INVALID_WEEKLY_TABLE_GAME_MASTER",
  );
  const timeZone = requireText(
    weeklyTable.timeZone,
    "INVALID_WEEKLY_TABLE_TIME_ZONE",
  );
  const locationName = weeklyTable.locationName?.trim();

  return {
    id: buildWeeklyTableSessionId(weeklyTableId, validDate),
    weeklyTableId,
    localDate: validDate,
    title,
    system,
    gameMasterName,
    startsAt: weeklyTable.startsAt,
    timeZone,
    ...(locationName ? {locationName} : {}),
    status: "scheduled",
  };
}

export function parseWeeklyTableSession(
  id: string,
  value: unknown,
): WeeklyTableSession {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }

  const data = value as Record<string, unknown>;

  const weeklyTableId = requireStoredText(data.weeklyTableId);
  const localDate = requireStoredLocalDate(data.localDate);
  const title = requireStoredText(data.title);
  const system = requireStoredText(data.system);
  const gameMasterName = requireStoredText(data.gameMasterName);
  const startsAt = requireStoredTime(data.startsAt);
  const timeZone = requireStoredText(data.timeZone);

  const expectedId = buildWeeklyTableSessionId(
    weeklyTableId,
    localDate,
  );

  if (id !== expectedId) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }

  if (
    data.status !== "scheduled" &&
    data.status !== "cancelled"
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }

  let locationName: string | undefined;

  if (data.locationName !== undefined) {
    locationName = requireStoredText(data.locationName);
  }

  return {
    id,
    weeklyTableId,
    localDate,
    title,
    system,
    gameMasterName,
    startsAt,
    timeZone,
    ...(locationName ? {locationName} : {}),
    status: data.status,
  };
}

function requireStoredText(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }

  return value.trim();
}

function requireStoredLocalDate(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }

  try {
    return requireLocalDate(value);
  } catch {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }
}

function requireStoredTime(value: unknown): string {
  if (
    typeof value !== "string" ||
    !LOCAL_TIME_PATTERN.test(value)
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_SESSION");
  }

  return value;
}
