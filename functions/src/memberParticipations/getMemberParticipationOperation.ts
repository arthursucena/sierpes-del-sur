import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  getMemberParticipationService,
  type MemberParticipationResult,
} from "./getMemberParticipationService";

interface GetMemberParticipationData {
  eventId?: unknown;
  memberId?: unknown;
}

type ParticipationService = (input: {
  adminUid: string;
  eventId: string;
  memberId: string;
}) => Promise<MemberParticipationResult | null>;

export async function handleGetMemberParticipation(
  request: CallableRequest<GetMemberParticipationData>,
  service: ParticipationService,
): Promise<MemberParticipationResult | null> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar participaciones.",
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
      "Los datos de participación no son válidos.",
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
        "No tenés permisos para consultar participaciones.",
      );

    case "INVALID_EVENT_ID":
    case "INVALID_MEMBER_ID":
      throw new HttpsError(
        "invalid-argument",
        "Los datos de participación no son válidos.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar la participación.",
      );
    }
  }
}

export const getMemberParticipationOperation = async (request: Parameters<typeof handleGetMemberParticipation>[0]) =>
  handleGetMemberParticipation(request, (input) =>
    getMemberParticipationService(getFirestore(), input),
  );
