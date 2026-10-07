import type {
  MemberParticipationRole,
} from "../memberParticipations/recordMemberParticipation";
import {
  transitionReservationStatus,
  type ReservationCommand,
  type ReservationStatus,
} from "../weeklyTables/reservationStateMachine";

export type ProjectableWeeklyTableAction =
  | "requested"
  | "waitlisted"
  | "confirmed"
  | "cancelled";

export type ProjectableEventParticipationAction =
  | "recorded"
  | "roles-updated"
  | "removed";

export type ProjectableWeeklyTableAttendanceAction =
  | "recorded"
  | "removed";

export interface ProjectableWeeklyTableAttendanceSubjectSnapshot {
  localDate: string;
  title: string;
  system: string;
  gameMasterName: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface ProjectableWeeklyTableSubjectSnapshot {
  title: string;
  system: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface ProjectableEventSubjectSnapshot {
  title: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface ProjectableWeeklyTableActivity {
  activityEventId: string;
  kind: "weekly-table-reservation";
  action: ProjectableWeeklyTableAction;
  occurredAt: string;
  actorUid: string;
  weeklyTableId: string;
  reservationId: string;
  aggregateRevision: number;
  subjectSnapshot: ProjectableWeeklyTableSubjectSnapshot;
}

export interface ProjectableWeeklyTableAttendanceActivity {
  activityEventId: string;
  kind: "weekly-table-attendance";
  action: ProjectableWeeklyTableAttendanceAction;
  occurredAt: string;
  actorUid: string;
  weeklyTableId: string;
  sessionId: string;
  aggregateRevision: number;
  source: "manual" | "rfid";
  subjectSnapshot: ProjectableWeeklyTableAttendanceSubjectSnapshot;
}

export interface ProjectableEventParticipationActivity {
  activityEventId: string;
  kind: "event-participation";
  action: ProjectableEventParticipationAction;
  occurredAt: string;
  actorUid: string;
  eventId: string;
  participationId: string;
  aggregateRevision: number;
  roles: MemberParticipationRole[];
  subjectSnapshot: ProjectableEventSubjectSnapshot;
}

export type ProjectableMemberActivity =
  | ProjectableWeeklyTableActivity
  | ProjectableWeeklyTableAttendanceActivity
  | ProjectableEventParticipationActivity;

export interface ProjectedEventParticipation {
  eventId: string;
  participationId: string;
  roles: MemberParticipationRole[];
  subjectSnapshot: ProjectableEventSubjectSnapshot;
}

export interface ProjectedWeeklyTableReservation {
  weeklyTableId: string;
  reservationId: string;
  status: Exclude<ReservationStatus, "cancelled">;
  subjectSnapshot: ProjectableWeeklyTableSubjectSnapshot;
}

export interface ProjectedWeeklyTableAttendance {
  weeklyTableId: string;
  sessionId: string;
  source: "manual" | "rfid";
  subjectSnapshot: ProjectableWeeklyTableAttendanceSubjectSnapshot;
}

export interface MemberLegajoProjection {
  eventParticipations: ProjectedEventParticipation[];
  weeklyTableReservations: ProjectedWeeklyTableReservation[];
  weeklyTableAttendances: ProjectedWeeklyTableAttendance[];
}

function orderAggregateActivities<
  T extends ProjectableMemberActivity,
>(
  activities: T[],
): T[] {
  const ordered = [...activities].sort(
    (left, right) =>
      left.aggregateRevision - right.aggregateRevision,
  );

  for (let index = 0; index < ordered.length; index += 1) {
    const expectedRevision = index + 1;
    const actualRevision = ordered[index]?.aggregateRevision;

    if (
      !Number.isSafeInteger(actualRevision) ||
      actualRevision !== expectedRevision
    ) {
      throw new Error("INVALID_AGGREGATE_REVISION_SEQUENCE");
    }
  }

  return ordered;
}

function projectEventParticipation(
  current: ProjectedEventParticipation | undefined,
  activity: ProjectableEventParticipationActivity,
): ProjectedEventParticipation | undefined {
  if (activity.action === "recorded") {
    if (current) {
      throw new Error("INVALID_EVENT_PARTICIPATION_TRANSITION");
    }

    return {
      eventId: activity.eventId,
      participationId: activity.participationId,
      roles: [...activity.roles],
      subjectSnapshot: activity.subjectSnapshot,
    };
  }

  if (!current) {
    throw new Error("INVALID_EVENT_PARTICIPATION_TRANSITION");
  }

  if (activity.action === "removed") {
    return undefined;
  }

  return {
    eventId: activity.eventId,
    participationId: activity.participationId,
    roles: [...activity.roles],
    subjectSnapshot: activity.subjectSnapshot,
  };
}

function reservationCommandFromActivity(
  action: ProjectableWeeklyTableAction,
): ReservationCommand {
  switch (action) {
  case "requested":
    return "request";
  case "waitlisted":
    return "waitlist";
  case "confirmed":
    return "confirm";
  case "cancelled":
    return "cancel";
  }
}

function projectWeeklyTableParticipation(
  current: ProjectedWeeklyTableReservation | undefined,
  activity: ProjectableWeeklyTableActivity,
): ProjectedWeeklyTableReservation | undefined {
  const currentStatus = current?.status ?? null;

  let transition;

  try {
    transition = transitionReservationStatus(
      currentStatus,
      reservationCommandFromActivity(activity.action),
    );
  } catch {
    throw new Error("INVALID_WEEKLY_TABLE_TRANSITION");
  }

  if (!transition.changed) {
    throw new Error("INVALID_WEEKLY_TABLE_TRANSITION");
  }

  if (transition.status === "cancelled") {
    return undefined;
  }

  return {
    weeklyTableId: activity.weeklyTableId,
    reservationId: activity.reservationId,
    status: transition.status,
    subjectSnapshot: activity.subjectSnapshot,
  };
}

function projectWeeklyTableAttendance(
  current: ProjectedWeeklyTableAttendance | undefined,
  activity: ProjectableWeeklyTableAttendanceActivity,
): ProjectedWeeklyTableAttendance | undefined {
  if (activity.action === "recorded") {
    if (current) {
      throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_TRANSITION");
    }

    return {
      weeklyTableId: activity.weeklyTableId,
      sessionId: activity.sessionId,
      source: activity.source,
      subjectSnapshot: activity.subjectSnapshot,
    };
  }

  if (!current) {
    throw new Error("INVALID_WEEKLY_TABLE_ATTENDANCE_TRANSITION");
  }

  return undefined;
}

export function projectMemberLegajo(
  activities: ProjectableMemberActivity[],
): MemberLegajoProjection {
  const eventActivities = new Map<
    string,
    ProjectableEventParticipationActivity[]
  >();

  const weeklyTableActivities = new Map<
    string,
    ProjectableWeeklyTableActivity[]
  >();

  const weeklyTableAttendanceActivities = new Map<
    string,
    ProjectableWeeklyTableAttendanceActivity[]
  >();

  for (const activity of activities) {
    if (activity.kind === "event-participation") {
      const aggregate = eventActivities.get(
        activity.participationId,
      ) ?? [];

      aggregate.push(activity);
      eventActivities.set(activity.participationId, aggregate);
      continue;
    }

    if (activity.kind === "weekly-table-attendance") {
      const aggregate = weeklyTableAttendanceActivities.get(
        activity.sessionId,
      ) ?? [];

      aggregate.push(activity);
      weeklyTableAttendanceActivities.set(
        activity.sessionId,
        aggregate,
      );
      continue;
    }

    const aggregate = weeklyTableActivities.get(
      activity.reservationId,
    ) ?? [];

    aggregate.push(activity);
    weeklyTableActivities.set(activity.reservationId, aggregate);
  }

  const eventParticipations: ProjectedEventParticipation[] = [];

  for (const aggregate of eventActivities.values()) {
    let current: ProjectedEventParticipation | undefined;

    for (const activity of orderAggregateActivities(aggregate)) {
      current = projectEventParticipation(current, activity);
    }

    if (current) {
      eventParticipations.push(current);
    }
  }

  const weeklyTableReservations:
    ProjectedWeeklyTableReservation[] = [];

  for (const aggregate of weeklyTableActivities.values()) {
    let current: ProjectedWeeklyTableReservation | undefined;

    for (const activity of orderAggregateActivities(aggregate)) {
      current = projectWeeklyTableParticipation(current, activity);
    }

    if (current) {
      weeklyTableReservations.push(current);
    }
  }

  const weeklyTableAttendances:
    ProjectedWeeklyTableAttendance[] = [];

  for (const aggregate of weeklyTableAttendanceActivities.values()) {
    let current: ProjectedWeeklyTableAttendance | undefined;

    for (const activity of orderAggregateActivities(aggregate)) {
      current = projectWeeklyTableAttendance(current, activity);
    }

    if (current) {
      weeklyTableAttendances.push(current);
    }
  }

  eventParticipations.sort((left, right) =>
    left.participationId.localeCompare(right.participationId),
  );

  weeklyTableReservations.sort((left, right) =>
    left.reservationId.localeCompare(right.reservationId),
  );

  weeklyTableAttendances.sort((left, right) =>
    left.sessionId.localeCompare(right.sessionId),
  );

  return {
    eventParticipations,
    weeklyTableReservations,
    weeklyTableAttendances,
  };
}
