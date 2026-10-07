import type {
  MemberParticipationRole,
} from "../memberParticipations/recordMemberParticipation";
import {
  buildWeeklyTableAttendanceSessionSnapshot,
  isWeeklyTableAttendanceSource,
  type WeeklyTableAttendanceSessionSnapshot,
  type WeeklyTableAttendanceSource,
} from "../weeklyTableAttendances/weeklyTableAttendance";
import {
  requireAggregateRevision,
} from "./aggregateRevision";

export type WeeklyTableActivityAction =
  | "requested"
  | "waitlisted"
  | "confirmed"
  | "cancelled";

export type EventParticipationActivityAction =
  | "recorded"
  | "roles-updated"
  | "removed";

export type WeeklyTableAttendanceActivityAction =
  | "recorded"
  | "removed";

export type WeeklyTableAttendanceSubjectSnapshot =
  WeeklyTableAttendanceSessionSnapshot;

export interface WeeklyTableSubjectSnapshot {
  title: string;
  system: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface EventSubjectSnapshot {
  title: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface WeeklyTableActivityEvent {
  kind: "weekly-table-reservation";
  action: WeeklyTableActivityAction;
  memberId: string;
  weeklyTableId: string;
  reservationId: string;
  aggregateRevision: number;
  actorUid: string;
  subjectSnapshot: WeeklyTableSubjectSnapshot;
}

export interface WeeklyTableAttendanceActivityEvent {
  kind: "weekly-table-attendance";
  action: WeeklyTableAttendanceActivityAction;
  memberId: string;
  weeklyTableId: string;
  sessionId: string;
  aggregateRevision: number;
  source: WeeklyTableAttendanceSource;
  actorUid: string;
  subjectSnapshot: WeeklyTableAttendanceSubjectSnapshot;
}

export interface EventParticipationActivityEvent {
  kind: "event-participation";
  action: EventParticipationActivityAction;
  memberId: string;
  eventId: string;
  participationId: string;
  aggregateRevision: number;
  roles: MemberParticipationRole[];
  actorUid: string;
  subjectSnapshot: EventSubjectSnapshot;
}

export type MemberActivityEvent =
  | WeeklyTableActivityEvent
  | WeeklyTableAttendanceActivityEvent
  | EventParticipationActivityEvent;

function requireIdentifier(value: string, field: string): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error(`INVALID_${field}`);
  }

  return normalized;
}

function requireSnapshotText(
  value: string,
  errorCode: string,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(errorCode);
  }

  return value.trim();
}

function normalizeOptionalSnapshotText(
  value: string | undefined,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();

  return normalized || undefined;
}

export function buildWeeklyTableSubjectSnapshot(
  snapshot: WeeklyTableSubjectSnapshot,
): WeeklyTableSubjectSnapshot {
  if (
    !Number.isInteger(snapshot.weekday) ||
    snapshot.weekday < 1 ||
    snapshot.weekday > 7
  ) {
    throw new Error("INVALID_WEEKLY_TABLE_SNAPSHOT");
  }

  const title = requireSnapshotText(
    snapshot.title,
    "INVALID_WEEKLY_TABLE_SNAPSHOT",
  );
  const system = requireSnapshotText(
    snapshot.system,
    "INVALID_WEEKLY_TABLE_SNAPSHOT",
  );
  const gameMasterName = requireSnapshotText(
    snapshot.gameMasterName,
    "INVALID_WEEKLY_TABLE_SNAPSHOT",
  );
  const startsAt = requireSnapshotText(
    snapshot.startsAt,
    "INVALID_WEEKLY_TABLE_SNAPSHOT",
  );
  const timeZone = requireSnapshotText(
    snapshot.timeZone,
    "INVALID_WEEKLY_TABLE_SNAPSHOT",
  );
  const locationName = normalizeOptionalSnapshotText(
    snapshot.locationName,
  );

  return {
    title,
    system,
    gameMasterName,
    weekday: snapshot.weekday,
    startsAt,
    timeZone,
    ...(locationName ? {locationName} : {}),
  };
}

export function buildEventSubjectSnapshot(
  snapshot: EventSubjectSnapshot,
): EventSubjectSnapshot {
  const title = requireSnapshotText(
    snapshot.title,
    "INVALID_EVENT_SNAPSHOT",
  );
  const startsAt = requireSnapshotText(
    snapshot.startsAt,
    "INVALID_EVENT_SNAPSHOT",
  );
  const timeZone = requireSnapshotText(
    snapshot.timeZone,
    "INVALID_EVENT_SNAPSHOT",
  );
  const locationName = normalizeOptionalSnapshotText(
    snapshot.locationName,
  );

  return {
    title,
    startsAt,
    timeZone,
    ...(locationName ? {locationName} : {}),
  };
}

export function buildWeeklyTableActivityEvent(
  input: WeeklyTableActivityEvent,
): WeeklyTableActivityEvent {
  return {
    kind: "weekly-table-reservation",
    action: input.action,
    memberId: requireIdentifier(input.memberId, "MEMBER_ID"),
    weeklyTableId: requireIdentifier(
      input.weeklyTableId,
      "WEEKLY_TABLE_ID",
    ),
    reservationId: requireIdentifier(
      input.reservationId,
      "RESERVATION_ID",
    ),
    aggregateRevision: requireAggregateRevision(
      input.aggregateRevision,
    ),
    actorUid: requireIdentifier(input.actorUid, "ACTOR_UID"),
    subjectSnapshot: buildWeeklyTableSubjectSnapshot(
      input.subjectSnapshot,
    ),
  };
}

export function buildEventParticipationActivityEvent(
  input: EventParticipationActivityEvent,
): EventParticipationActivityEvent {
  if (!Array.isArray(input.roles) || input.roles.length === 0) {
    throw new Error("INVALID_ROLES");
  }

  return {
    kind: "event-participation",
    action: input.action,
    memberId: requireIdentifier(input.memberId, "MEMBER_ID"),
    eventId: requireIdentifier(input.eventId, "EVENT_ID"),
    participationId: requireIdentifier(
      input.participationId,
      "PARTICIPATION_ID",
    ),
    aggregateRevision: requireAggregateRevision(
      input.aggregateRevision,
    ),
    roles: [...new Set(input.roles)],
    actorUid: requireIdentifier(input.actorUid, "ACTOR_UID"),
    subjectSnapshot: buildEventSubjectSnapshot(
      input.subjectSnapshot,
    ),
  };
}

export function buildWeeklyTableAttendanceActivityEvent(
  input: WeeklyTableAttendanceActivityEvent,
): WeeklyTableAttendanceActivityEvent {
  if (!isWeeklyTableAttendanceSource(input.source)) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_SOURCE");
  }

  return {
    kind: "weekly-table-attendance",
    action: input.action,
    memberId: requireIdentifier(input.memberId, "MEMBER_ID"),
    weeklyTableId: requireIdentifier(
      input.weeklyTableId,
      "WEEKLY_TABLE_ID",
    ),
    sessionId: requireIdentifier(
      input.sessionId,
      "WEEKLY_TABLE_SESSION_ID",
    ),
    aggregateRevision: requireAggregateRevision(
      input.aggregateRevision,
    ),
    source: input.source,
    actorUid: requireIdentifier(input.actorUid, "ACTOR_UID"),
    subjectSnapshot: buildWeeklyTableAttendanceSessionSnapshot(
      input.subjectSnapshot,
    ),
  };
}
