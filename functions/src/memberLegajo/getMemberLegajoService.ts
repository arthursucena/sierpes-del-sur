import {
  Firestore,
  Timestamp,
} from "firebase-admin/firestore";

import {
  isMemberParticipationRole,
  type MemberParticipationRole,
} from "../memberParticipations/recordMemberParticipation";
import {
  buildWeeklyTableAttendanceSessionSnapshot,
  isWeeklyTableAttendanceSource,
} from "../weeklyTableAttendances/weeklyTableAttendance";
import {
  projectMemberLegajo,
  type ProjectedEventParticipation,
  type ProjectedWeeklyTableReservation,
} from "./projectMemberLegajo";

export type MemberLegajoWeeklyTableAction =
  | "requested"
  | "waitlisted"
  | "confirmed"
  | "cancelled";

export type MemberLegajoEventParticipationAction =
  | "recorded"
  | "roles-updated"
  | "removed";

export type MemberLegajoWeeklyTableAttendanceAction =
  | "recorded"
  | "removed";

export interface MemberLegajoWeeklyTableSubjectSnapshot {
  title: string;
  system: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface MemberLegajoEventSubjectSnapshot {
  title: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface MemberLegajoWeeklyTableActivity {
  activityEventId: string;
  kind: "weekly-table-reservation";
  action: MemberLegajoWeeklyTableAction;
  occurredAt: string;
  actorUid: string;
  weeklyTableId: string;
  reservationId: string;
  aggregateRevision: number;
  subjectSnapshot: MemberLegajoWeeklyTableSubjectSnapshot;
}

export interface MemberLegajoWeeklyTableAttendanceActivity {
  activityEventId: string;
  kind: "weekly-table-attendance";
  action: MemberLegajoWeeklyTableAttendanceAction;
  occurredAt: string;
  actorUid: string;
  weeklyTableId: string;
  sessionId: string;
  aggregateRevision: number;
  source: "manual" | "rfid";
  subjectSnapshot: {
    localDate: string;
    title: string;
    system: string;
    gameMasterName: string;
    startsAt: string;
    timeZone: string;
    locationName?: string;
  };
}

export interface MemberLegajoEventParticipationActivity {
  activityEventId: string;
  kind: "event-participation";
  action: MemberLegajoEventParticipationAction;
  occurredAt: string;
  actorUid: string;
  eventId: string;
  participationId: string;
  aggregateRevision: number;
  roles: MemberParticipationRole[];
  subjectSnapshot: MemberLegajoEventSubjectSnapshot;
}

export type MemberLegajoActivity =
  | MemberLegajoWeeklyTableActivity
  | MemberLegajoWeeklyTableAttendanceActivity
  | MemberLegajoEventParticipationActivity;

export interface MemberLegajo {
  memberId: string;
  displayName: string;
  email: string;
  status: "active" | "inactive";
  joinedAt: string;
  eventParticipations: ProjectedEventParticipation[];
  weeklyTableReservations: ProjectedWeeklyTableReservation[];
  weeklyTableAttendances: ReturnType<
    typeof projectMemberLegajo
  >["weeklyTableAttendances"];
}

export interface GetMemberLegajoServiceInput {
  adminUid: string;
  memberId: string;
}

function requireString(
  value: unknown,
  errorCode: string,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(errorCode);
  }

  return value.trim();
}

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

function requireTimestamp(value: unknown): Timestamp {
  if (!(value instanceof Timestamp)) {
    throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
  }

  return value;
}

function isWeeklyTableAction(
  value: unknown,
): value is MemberLegajoWeeklyTableAction {
  return (
    value === "requested" ||
    value === "waitlisted" ||
    value === "confirmed" ||
    value === "cancelled"
  );
}

function isWeeklyTableAttendanceAction(
  value: unknown,
): value is MemberLegajoWeeklyTableAttendanceAction {
  return value === "recorded" || value === "removed";
}

function isEventParticipationAction(
  value: unknown,
): value is MemberLegajoEventParticipationAction {
  return (
    value === "recorded" ||
    value === "roles-updated" ||
    value === "removed"
  );
}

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

function buildWeeklyTableActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): MemberLegajoWeeklyTableActivity {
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

function buildWeeklyTableAttendanceActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): MemberLegajoWeeklyTableAttendanceActivity {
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

function buildEventParticipationActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): MemberLegajoEventParticipationActivity {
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

function buildMemberActivity(
  activityEventId: string,
  data: Record<string, unknown>,
): MemberLegajoActivity {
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

export async function getMemberLegajoService(
  db: Firestore,
  input: GetMemberLegajoServiceInput,
): Promise<MemberLegajo> {
  const adminUid = input.adminUid.trim();
  const memberId = input.memberId.trim();

  if (!adminUid) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!memberId) {
    throw new Error("INVALID_MEMBER_ID");
  }

  const [accountSnapshot, memberSnapshot] = await Promise.all([
    db.collection("accounts").doc(adminUid).get(),
    db.collection("members").doc(memberId).get(),
  ]);

  if (!accountSnapshot.exists) {
    throw new Error("ACCOUNT_NOT_FOUND");
  }

  if (accountSnapshot.get("role") !== "admin") {
    throw new Error("ADMIN_REQUIRED");
  }

  if (!memberSnapshot.exists) {
    throw new Error("MEMBER_NOT_FOUND");
  }

  const displayName = requireString(
    memberSnapshot.get("displayName"),
    "INVALID_MEMBER_DATA",
  );
  const email = requireString(
    memberSnapshot.get("email"),
    "INVALID_MEMBER_DATA",
  );
  const joinedAt = requireString(
    memberSnapshot.get("joinedAt"),
    "INVALID_MEMBER_DATA",
  );
  const status = memberSnapshot.get("status");

  if (status !== "active" && status !== "inactive") {
    throw new Error("INVALID_MEMBER_DATA");
  }

  const activitySnapshot = await db
    .collection("memberActivityEvents")
    .where("memberId", "==", memberId)
    .get();

  const activities = activitySnapshot.docs.map(
    (document) => {
      const data = document.data();

      if (data.memberId !== memberId) {
        throw new Error("INVALID_MEMBER_ACTIVITY_DATA");
      }

      return buildMemberActivity(document.id, data);
    },
  );

  let projection;

  try {
    projection = projectMemberLegajo(activities);
  } catch (error) {
    if (
      error instanceof Error &&
      (
        error.message === "INVALID_EVENT_PARTICIPATION_TRANSITION" ||
        error.message === "INVALID_WEEKLY_TABLE_TRANSITION" ||
        error.message === "INVALID_WEEKLY_TABLE_ATTENDANCE_TRANSITION" ||
        error.message === "INVALID_AGGREGATE_REVISION_SEQUENCE"
      )
    ) {
      const mappedError: Error & {cause?: unknown} = new Error(
        "INVALID_MEMBER_ACTIVITY_DATA",
      );

      mappedError.cause = error;

      throw mappedError;
    }

    throw error;
  }

  return {
    memberId,
    displayName,
    email,
    status,
    joinedAt,
    ...projection,
  };
}
