import {getFirestore} from "firebase-admin/firestore";
import {type CallableRequest, HttpsError} from "firebase-functions/v2/https";
import {campaignService} from "./campaignService";
export const campaignWorkspaceOperation = async (request: CallableRequest<Record<string, unknown>>) => {
  if (!request.auth?.uid || request.auth.token.email_verified !== true) {
    throw new HttpsError(
      "unauthenticated",
      "Ingresá con una cuenta verificada.",
    );
  }
  if (
    !request.data ||
    typeof request.data !== "object" ||
    typeof request.data.command !== "string"
  ) {
    throw new HttpsError("invalid-argument", "La solicitud no es válida.");
  }
  try {
    return await campaignService(
      getFirestore(),
      request.auth.uid,
      request.data.command,
      request.data,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "CAMPAIGN_FORBIDDEN") {
      throw new HttpsError(
        "permission-denied",
        "No tenés acceso a esta campaña o acción.",
      );
    }
    if (message === "CAMPAIGN_NOT_FOUND") {
      throw new HttpsError("not-found", "La campaña no existe.");
    }
    if (
      message === "INVALID_CAMPAIGN_DATA" ||
      message === "CAMPAIGN_INVALID_MEMBER"
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Revisá los campos y seleccioná socios activos.",
      );
    }
    if (
      message === "CAMPAIGN_ARCHIVED" ||
      message === "CAMPAIGN_SESSION_UNAVAILABLE"
    ) {
      throw new HttpsError(
        "failed-precondition",
        "La campaña está archivada o la sesión no está disponible.",
      );
    }
    throw new HttpsError(
      "internal",
      "No pudimos completar la solicitud. Volvé a intentar.",
    );
  }
};
