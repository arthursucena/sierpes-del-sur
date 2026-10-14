import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import type {MemberLegajo} from "./getMemberLegajoService";
import {
  getMyMemberLegajoService,
} from "./getMyMemberLegajoService";

type MyMemberLegajoService = (input: {
  uid: string;
}) => Promise<MemberLegajo>;

/**
 * Handles the authenticated member legajo callable.
 *
 * @param {CallableRequest<unknown>} request Callable request.
 * @param {MyMemberLegajoService} service Member legajo service.
 * @return {Promise<MemberLegajo>} Authenticated member legajo.
 */
export async function handleGetMyMemberLegajo(
  request: CallableRequest<unknown>,
  service: MyMemberLegajoService,
): Promise<MemberLegajo> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar tu legajo.",
    );
  }

  try {
    return await service({
      uid: request.auth.uid,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "MEMBER_IDENTITY_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "Tu cuenta no tiene una identidad de socio válida.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "failed-precondition",
        "Tu cuenta no está vinculada a un socio válido.",
      );

    case "INVALID_MEMBER_DATA":
    case "INVALID_MEMBER_ACTIVITY_DATA":
      throw new HttpsError(
        "internal",
        "Tu legajo contiene datos inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar tu legajo.",
      );
    }
  }
}

export const getMyMemberLegajoOperation = async (request: Parameters<typeof handleGetMyMemberLegajo>[0]) =>
  handleGetMyMemberLegajo(request, (input) =>
    getMyMemberLegajoService(getFirestore(), input),
  );
