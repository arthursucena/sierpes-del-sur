export type WeeklyTableUpdateStatus = "open" | "paused";

export interface WeeklyTableUpdate {
  title: string;
  system: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
  synopsis?: string;
  tone?: string;
  commitment?: string;
  requirements?: string;
  ageGuidance?: string;
  safetyAgreements?: string;
  capacity: number;
  beginnerFriendly: boolean;
  status: WeeklyTableUpdateStatus;
}

export interface WeeklyTableUpdateState {
  confirmedCount: number;
}

export const descriptionLimits = {
  synopsis: 1200, tone: 300, commitment: 500,
  requirements: 600, ageGuidance: 200, safetyAgreements: 1000,
} as const;

/**
 * Validates descriptions and preserves empty values for clearing.
 * @param {Record<string, unknown>} value Proposed description fields.
 * @return {Partial<WeeklyTableUpdate>} Validated text fields.
 */
export function validateTableDescription(
  value: Record<string, unknown>,
): Partial<WeeklyTableUpdate> {
  return Object.fromEntries(Object.entries(descriptionLimits).flatMap(
    ([key, limit]) => {
      const text = value[key];
      if (text === undefined) return [];
      if (typeof text !== "string" || text.trim().length > limit) {
        throw new Error("INVALID_WEEKLY_TABLE_DESCRIPTION");
      }
      return [[key, text.trim()]];
    },
  ));
}

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Validates an administrative weekly-table update against trusted state.
 *
 * confirmedCount is intentionally absent from the client-controlled update.
 * Capacity can never be reduced below the number of confirmed reservations.
 *
 * @param {WeeklyTableUpdate} update Proposed administrative update.
 * @param {WeeklyTableUpdateState} state Trusted current table state.
 * @return {WeeklyTableUpdate} Normalized update.
 */
export function validateWeeklyTableUpdate(
  update: WeeklyTableUpdate,
  state: WeeklyTableUpdateState,
): WeeklyTableUpdate {
  const title = update.title.trim();
  const system = update.system.trim();
  const gameMasterName = update.gameMasterName.trim();
  const timeZone = update.timeZone.trim();
  const locationName = update.locationName?.trim();

  if (!title) {
    throw new Error("INVALID_WEEKLY_TABLE_TITLE");
  }

  if (!system) {
    throw new Error("INVALID_WEEKLY_TABLE_SYSTEM");
  }

  if (!gameMasterName) {
    throw new Error("INVALID_WEEKLY_TABLE_GAME_MASTER");
  }

  if (
    !Number.isInteger(update.weekday) ||
    update.weekday < 1 ||
    update.weekday > 7
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_WEEKDAY");
  }

  if (!LOCAL_TIME_PATTERN.test(update.startsAt)) {
    throw new Error("INVALID_WEEKLY_TABLE_START_TIME");
  }

  if (!timeZone) {
    throw new Error("INVALID_WEEKLY_TABLE_TIME_ZONE");
  }

  if (!Number.isInteger(update.capacity) || update.capacity < 1) {
    throw new Error("INVALID_WEEKLY_TABLE_CAPACITY");
  }

  if (typeof update.beginnerFriendly !== "boolean") {
    throw new Error("INVALID_WEEKLY_TABLE_BEGINNER_FRIENDLY");
  }

  if (
    !Number.isInteger(state.confirmedCount) ||
    state.confirmedCount < 0
  ) {
    throw new Error("INVALID_CONFIRMED_COUNT");
  }

  if (update.capacity < state.confirmedCount) {
    throw new Error("CAPACITY_BELOW_CONFIRMED_COUNT");
  }

  if (
    update.status !== "open" &&
    update.status !== "paused"
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_STATUS");
  }

  return {
    ...validateTableDescription({...update}),
    title,
    system,
    gameMasterName,
    weekday: update.weekday,
    startsAt: update.startsAt,
    timeZone,
    capacity: update.capacity,
    beginnerFriendly: update.beginnerFriendly,
    status: update.status,
    ...(locationName ? {locationName} : {}),
  };
}
