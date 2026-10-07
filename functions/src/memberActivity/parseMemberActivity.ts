import {Timestamp} from "firebase-admin/firestore";

import {
  isMemberParticipationRole,
} from "../memberParticipations/recordMemberParticipation";
import {
  buildWeeklyTableAttendanceSessionSnapshot,
  isWeeklyTableAttendanceSource,
} from "../weeklyTableAttendances/weeklyTableAttendance";

import {
  type ProjectableEventParticipationAction,
  type ProjectableEventParticipationActivity,
  type ProjectableMemberActivity,
  type ProjectableWeeklyTableAction,
  type ProjectableWeeklyTableActivity,
  type ProjectableWeeklyTableAttendanceAction,
  type ProjectableWeeklyTableAttendanceActivity,
} from "./memberActivityProjection";

/**
 * Requires a non-empty string.
 *
 * @param {unknown} value Stored value.
 * @param {string} errorCode Domain error code.
 * @return {string} Normalized string.
 */
function requireString(
  value: unknown,
  errorCode: string,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(errorCode);
  }

  return value.trim();
}

/**
 * Parses an optional non-empty string.
 *
 * @param {unknown} value Stored value.
 * @param {string} errorCode Domain error code.
 * @return {string|undefined} Normalized optional string.
 */
function optionalString(
  value: unknown,
  errorCode: string,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new Error(errorCode);
  }

  return value.trim();
}

/**
 * Requires a positive safe aggregate revision.
 *
 * @param {unknown} value Stored revision.
 * @return {number} Valid aggregate revision.
 */
function requireAggregateRevision(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1
  ) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  return value;
}

/**
 * Requires an ISO weekday from 1 through 7.
 *
 * @param {unknown} value Stored weekday.
 * @return {number} Valid ISO weekday.
 */
function requireIsoWeekday(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 7
  ) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  return value;
}

/**
 * Requires a Firestore timestamp.
 *
 * @param {unknown} value Stored timestamp.
 * @return {Timestamp} Valid Firestore timestamp.
 */
function requireTimestamp(value: unknown): Timestamp {
  if (!(value instanceof Timestamp)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  return value;
}

/**
 * Checks a weekly table reservation action.
 *
 * @param {unknown} value Stored action.
 * @return {boolean} Whether the action is valid.
 */
function isWeeklyTableAction(
  value: unknown,
): value is ProjectableWeeklyTableAction {
  return (
    value === "requested" ||
    value === "waitlisted" ||
    value === "confirmed" ||
    value === "cancelled"
  );
}

/**
 * Checks a weekly table attendance action.
 *
 * @param {unknown} value Stored action.
 * @return {boolean} Whether the action is valid.
 */
function isWeeklyTableAttendanceAction(
  value: unknown,
): value is ProjectableWeeklyTableAttendanceAction {
  return value === "recorded" || value === "removed";
}

/**
 * Checks an event participation action.
 *
 * @param {unknown} value Stored action.
 * @return {boolean} Whether the action is valid.
 */
function isEventParticipationAction(
  value: unknown,
): value is ProjectableEventParticipationAction {
  return (
    value === "recorded" ||
    value === "roles-updated" ||
    value === "removed"
  );
}

/**
 * Requires a plain object-like record.
 *
 * @param {unknown} value Stored value.
 * @return {Record<string, unknown>} Valid record.
 */
function requireObject(
  value: unknown,
): Record<string, unknown> {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  return value as Record<string, unknown>;
}

/**
 * Parses a weekly table reservation activity fact.
 *
 * @param {string} activityEventId Immutable activity event ID.
 * @param {Record<string, unknown>} data Stored activity data.
 * @return {ProjectableWeeklyTableActivity} Parsed activity.
 */
function buildWeeklyTableActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): ProjectableWeeklyTableActivity {
  if (!isWeeklyTableAction(data.action)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  const subject = requireObject(data.subjectSnapshot);
  const locationName = optionalString(
    subject.locationName,
    "INVALID_MEMBER_ACTIVITY_DATA",
  );

  return {
    activityEventId,
    kind: "weekly-table-reservation",
    action: data.action,
    occurredAt: requireTimestamp(data.occurredAt)
      .toDate()
      .toISOString(),
    actorUid: requireString(
      data.actorUid,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    weeklyTableId: requireString(
      data.weeklyTableId,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    reservationId: requireString(
      data.reservationId,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    aggregateRevision: requireAggregateRevision(
      data.aggregateRevision,
    ),
    subjectSnapshot: {
      title: requireString(
        subject.title,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      system: requireString(
        subject.system,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      gameMasterName: requireString(
        subject.gameMasterName,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      weekday: requireIsoWeekday(subject.weekday),
      startsAt: requireString(
        subject.startsAt,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      timeZone: requireString(
        subject.timeZone,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      ...(locationName ? {locationName} : {}),
    },
  };
}

/**
 * Parses a weekly table attendance activity fact.
 *
 * @param {string} activityEventId Immutable activity event ID.
 * @param {Record<string, unknown>} data Stored activity data.
 * @return {ProjectableWeeklyTableAttendanceActivity} Parsed activity.
 */
function buildWeeklyTableAttendanceActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): ProjectableWeeklyTableAttendanceActivity {
  if (!isWeeklyTableAttendanceAction(data.action)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  if (!isWeeklyTableAttendanceSource(data.source)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  const subject = requireObject(data.subjectSnapshot);

  let subjectSnapshot;

  try {
    subjectSnapshot = buildWeeklyTableAttendanceSessionSnapshot({
      localDate: requireString(
        subject.localDate,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      title: requireString(
        subject.title,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      system: requireString(
        subject.system,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      gameMasterName: requireString(
        subject.gameMasterName,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      startsAt: requireString(
        subject.startsAt,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      timeZone: requireString(
        subject.timeZone,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      ...(subject.locationName !== undefined ?
        {
          locationName: requireString(
            subject.locationName,
            "INVALID_MEMBER_ACTIVITY_DATA",
          ),
        } :
        {}),
    });
  } catch {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  return {
    activityEventId,
    kind: "weekly-table-attendance",
    action: data.action,
    occurredAt: requireTimestamp(data.occurredAt)
      .toDate()
      .toISOString(),
    actorUid: requireString(
      data.actorUid,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    weeklyTableId: requireString(
      data.weeklyTableId,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    sessionId: requireString(
      data.sessionId,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    aggregateRevision: requireAggregateRevision(
      data.aggregateRevision,
    ),
    source: data.source,
    subjectSnapshot,
  };
}

/**
 * Parses an event participation activity fact.
 *
 * @param {string} activityEventId Immutable activity event ID.
 * @param {Record<string, unknown>} data Stored activity data.
 * @return {ProjectableEventParticipationActivity} Parsed activity.
 */
function buildEventParticipationActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): ProjectableEventParticipationActivity {
  if (!isEventParticipationAction(data.action)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  if (
    !Array.isArray(data.roles) ||
    data.roles.length === 0 ||
    !data.roles.every(isMemberParticipationRole)
  ) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  const subject = requireObject(data.subjectSnapshot);
  const locationName = optionalString(
    subject.locationName,
    "INVALID_MEMBER_ACTIVITY_DATA",
  );

  return {
    activityEventId,
    kind: "event-participation",
    action: data.action,
    occurredAt: requireTimestamp(data.occurredAt)
      .toDate()
      .toISOString(),
    actorUid: requireString(
      data.actorUid,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    eventId: requireString(
      data.eventId,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    participationId: requireString(
      data.participationId,
      "INVALID_MEMBER_ACTIVITY_DATA",
    ),
    aggregateRevision: requireAggregateRevision(
      data.aggregateRevision,
    ),
    roles: [...new Set(data.roles)],
    subjectSnapshot: {
      title: requireString(
        subject.title,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      startsAt: requireString(
        subject.startsAt,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      timeZone: requireString(
        subject.timeZone,
        "INVALID_MEMBER_ACTIVITY_DATA",
      ),
      ...(locationName ? {locationName} : {}),
    },
  };
}

/**
 * Parses an immutable member activity fact for causal projection.
 *
 * @param {string} activityEventId Immutable activity event ID.
 * @param {Record<string, unknown>} data Stored activity data.
 * @return {ProjectableMemberActivity} Parsed causal activity.
 */
export function buildMemberActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): ProjectableMemberActivity {
  if (data.kind === "weekly-table-reservation") {
    return buildWeeklyTableActivity(activityEventId, data);
  }

  if (data.kind === "weekly-table-attendance") {
    return buildWeeklyTableAttendanceActivity(
      activityEventId,
      data,
    );
  }

  if (data.kind === "event-participation") {
    return buildEventParticipationActivity(
      activityEventId,
      data,
    );
  }

  throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
}

