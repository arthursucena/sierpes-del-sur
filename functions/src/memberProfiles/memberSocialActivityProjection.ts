import {
  type MemberLegajoProjection,
} from "../memberLegajo/projectMemberLegajo";
import {type MemberParticipationRole} from
  "../memberParticipations/recordMemberParticipation";

export interface VisibleEventParticipation {
  eventId: string;
  roles: MemberParticipationRole[];
  event: {
    title: string;
    startsAt: string;
    timeZone: string;
    locationName?: string;
  };
}

export interface VisibleWeeklyTableAttendance {
  weeklyTableId: string;
  sessionId: string;
  session: {
    localDate: string;
    title: string;
    system: string;
    gameMasterName: string;
    startsAt: string;
    timeZone: string;
    locationName?: string;
  };
}

export interface MemberSocialActivityProjection {
  eventParticipations: VisibleEventParticipation[];
  weeklyTableAttendances: VisibleWeeklyTableAttendance[];
}

/**
 * Builds the social projection from the already-resolved causal projection.
 *
 * Operational identifiers and attendance recording source are deliberately
 * excluded from the social contract.
 *
 * @param {MemberLegajoProjection} projection Resolved causal projection.
 * @return {MemberSocialActivityProjection} Social-safe activity projection.
 */
export function projectMemberSocialActivity(
  projection: MemberLegajoProjection,
): MemberSocialActivityProjection {
  return {
    eventParticipations: projection.eventParticipations.map(
      (participation) => ({
        eventId: participation.eventId,
        roles: [...participation.roles],
        event: {
          title: participation.subjectSnapshot.title,
          startsAt: participation.subjectSnapshot.startsAt,
          timeZone: participation.subjectSnapshot.timeZone,
          ...(participation.subjectSnapshot.locationName ?
            {
              locationName:
                participation.subjectSnapshot.locationName,
            } :
            {}),
        },
      }),
    ),
    weeklyTableAttendances: projection.weeklyTableAttendances.map(
      (attendance) => ({
        weeklyTableId: attendance.weeklyTableId,
        sessionId: attendance.sessionId,
        session: {
          localDate: attendance.subjectSnapshot.localDate,
          title: attendance.subjectSnapshot.title,
          system: attendance.subjectSnapshot.system,
          gameMasterName:
            attendance.subjectSnapshot.gameMasterName,
          startsAt: attendance.subjectSnapshot.startsAt,
          timeZone: attendance.subjectSnapshot.timeZone,
          ...(attendance.subjectSnapshot.locationName ?
            {
              locationName:
                attendance.subjectSnapshot.locationName,
            } :
            {}),
        },
      }),
    ),
  };
}
