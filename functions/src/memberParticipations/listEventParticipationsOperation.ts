import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  listEventParticipationsService,
  type EventParticipationResult,
} from "./listEventParticipationsService";

interface ListEventParticipationsData {
  eventId?: unknown;
}

type ParticipationService = (input: {
  adminUid: string;
  eventId: string;
}) => Promise<EventParticipationResult[]>;

export async function handleListEventParticipations(
  request: CallableRequest<ListEventParticipationsData>,
  service: ParticipationService,
): Promise<EventParticipationResult[]> {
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

  if (!eventId) {
    throw new HttpsError(
      "invalid-argument",
      "El evento no es válido.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
      eventId,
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
      throw new HttpsError(
        "invalid-argument",
        "El evento no es válido.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar las participaciones.",
      );
    }
  }
}

export const listEventParticipationsOperation = async (request: Parameters<typeof handleListEventParticipations>[0]) =>
  handleListEventParticipations(request, (input) =>
    listEventParticipationsService(getFirestore(), input),
  );
