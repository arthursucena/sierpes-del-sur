import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  deleteMemberParticipationService,
  type DeleteMemberParticipationResult,
} from "./deleteMemberParticipationService";

interface DeleteMemberParticipationData {
  eventId?: unknown;
  memberId?: unknown;
}

type ParticipationService = (input: {
  adminUid: string;
  eventId: string;
  memberId: string;
}) => Promise<DeleteMemberParticipationResult>;

export async function handleDeleteMemberParticipation(
  request: CallableRequest<DeleteMemberParticipationData>,
  service: ParticipationService,
): Promise<DeleteMemberParticipationResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para eliminar una participación.",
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

  if (!eventId || !memberId) {
    throw new HttpsError(
      "invalid-argument",
      "El evento y el socio son obligatorios.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
      eventId,
      memberId,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para eliminar participaciones.",
      );

    case "INVALID_EVENT_ID":
    case "INVALID_MEMBER_ID":
      throw new HttpsError(
        "invalid-argument",
        "El evento o el socio no son válidos.",
      );

    case "EVENT_NOT_FOUND":
    case "MEMBER_NOT_FOUND":
    case "PARTICIPATION_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "No encontramos la participación indicada.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos eliminar la participación.",
      );
    }
  }
}

export const deleteMemberParticipationOperation = async (request: Parameters<typeof handleDeleteMemberParticipation>[0]) =>
  handleDeleteMemberParticipation(request, (input) =>
    deleteMemberParticipationService(getFirestore(), input),
  );
