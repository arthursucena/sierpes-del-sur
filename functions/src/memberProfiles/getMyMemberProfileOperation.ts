import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  getMyMemberProfileService,
  type MyMemberProfile,
} from "./getMyMemberProfileService";

type GetMyMemberProfileService = (input: {
  uid: string;
}) => Promise<MyMemberProfile>;

/**
 * Handles the authenticated member profile read callable.
 *
 * @param {CallableRequest<unknown>} request Firebase callable request.
 * @param {GetMyMemberProfileService} service Member profile service.
 * @return {Promise<MyMemberProfile>} Authenticated member profile.
 */
export async function handleGetMyMemberProfile(
  request: CallableRequest<unknown>,
  service: GetMyMemberProfileService,
): Promise<MyMemberProfile> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar tu perfil.",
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
        "No encontramos el socio vinculado a tu cuenta.",
      );

    case "INVALID_MEMBER_PROFILE_DATA":
      throw new HttpsError(
        "internal",
        "Tu perfil contiene datos inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar tu perfil.",
      );
    }
  }
}

export const getMyMemberProfileOperation = async (request: Parameters<typeof handleGetMyMemberProfile>[0]) =>
  handleGetMyMemberProfile(request, (input) =>
    getMyMemberProfileService(getFirestore(), input),
  );
