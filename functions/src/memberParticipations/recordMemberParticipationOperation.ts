import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  isMemberParticipationRole,
  type MemberParticipationRole,
} from "./recordMemberParticipation";
import {
  recordMemberParticipationService,
  type RecordMemberParticipationResult,
} from "./recordMemberParticipationService";

interface RecordMemberParticipationData {
  eventId?: unknown;
  memberId?: unknown;
  roles?: unknown;
}

type ParticipationService = (input: {
  adminUid: string;
  eventId: string;
  memberId: string;
  roles: MemberParticipationRole[];
}) => Promise<RecordMemberParticipationResult>;

/**
 * Handles the callable boundary for recording member participation.
 *
 * Administrative authority comes exclusively from the authenticated uid.
 *
 * @param {CallableRequest<RecordMemberParticipationData>} request
 * Callable request.
 * @param {ParticipationService} service Trusted participation service.
 * @return {Promise<RecordMemberParticipationResult>} Participation result.
 */
export async function handleRecordMemberParticipation(
  request: CallableRequest<RecordMemberParticipationData>,
  service: ParticipationService,
): Promise<RecordMemberParticipationResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para registrar participaciones.",
    );
  }

  const eventId =
    typeof request.data?.eventId === "string" ?
      request.data.eventId.trim() :
      "";

  const memberId =
    typeof request.data?.memberId === "string" ?
      request.data.memberId.trim() :
      "";

  const roles = request.data?.roles;

  if (!eventId) {
    throw new HttpsError(
      "invalid-argument",
      "El evento seleccionado no es válido.",
    );
  }

  if (!memberId) {
    throw new HttpsError(
      "invalid-argument",
      "El socio seleccionado no es válido.",
    );
  }

  if (
    !Array.isArray(roles) ||
    roles.length === 0 ||
    !roles.every(isMemberParticipationRole)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Los roles de participación no son válidos.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
      eventId,
      memberId,
      roles,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para registrar participaciones.",
      );

    case "EVENT_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "El evento seleccionado ya no existe.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "El socio seleccionado ya no existe.",
      );

    case "INVALID_EVENT_ID":
    case "INVALID_MEMBER_ID":
    case "INVALID_PARTICIPATION_ROLES":
      throw new HttpsError(
        "invalid-argument",
        "Los datos de participación no son válidos.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos registrar la participación.",
      );
    }
  }
}

export const recordMemberParticipationOperation = async (request: Parameters<typeof handleRecordMemberParticipation>[0]) =>
  handleRecordMemberParticipation(request, (input) =>
    recordMemberParticipationService(getFirestore(), input),
  );
