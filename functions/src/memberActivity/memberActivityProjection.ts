import type {
  MemberParticipationRole,
} from "../memberParticipations/recordMemberParticipation";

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
