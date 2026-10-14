import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  updateMyMemberProfileService,
  type UpdateMyMemberProfileResult,
} from "./updateMyMemberProfileService";

interface UpdateMyMemberProfileData {
  profile?: unknown;
}

type UpdateMyMemberProfileService = (input: {
  uid: string;
  profile: unknown;
}) => Promise<UpdateMyMemberProfileResult>;

/**
 * Handles the authenticated member profile update callable.
 *
 * @param {CallableRequest<UpdateMyMemberProfileData>} request Callable request.
 * @param {UpdateMyMemberProfileService} service Member profile service.
 * @return {Promise<UpdateMyMemberProfileResult>} Persisted member profile.
 */
export async function handleUpdateMyMemberProfile(
  request: CallableRequest<UpdateMyMemberProfileData>,
  service: UpdateMyMemberProfileService,
): Promise<UpdateMyMemberProfileResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para actualizar tu perfil.",
    );
  }

  if (!request.data || !("profile" in request.data)) {
    throw new HttpsError(
      "invalid-argument",
      "El perfil no es válido.",
    );
  }

  try {
    return await service({
      uid: request.auth.uid,
      profile: request.data.profile,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "INVALID_MEMBER_PROFILE":
      throw new HttpsError(
        "invalid-argument",
        "El perfil no es válido.",
      );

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

    default:
      throw new HttpsError(
        "internal",
        "No pudimos actualizar tu perfil.",
      );
    }
  }
}

export const updateMyMemberProfileOperation = async (request: Parameters<typeof handleUpdateMyMemberProfile>[0]) =>
  handleUpdateMyMemberProfile(request, (input) =>
    updateMyMemberProfileService(getFirestore(), input),
  );
