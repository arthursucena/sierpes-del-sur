import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  getMemberProfileService,
} from "./getMemberProfileService";
import {
  type VisibleMemberProfile,
} from "./memberProfileProjection";

interface GetMemberProfileData {
  memberId?: unknown;
}

type GetMemberProfileService = (input: {
  uid: string;
  memberId: string;
}) => Promise<VisibleMemberProfile>;

/**
 * Handles the member-to-member profile read callable.
 *
 * @param {CallableRequest<GetMemberProfileData>} request Callable request.
 * @param {GetMemberProfileService} service Trusted profile service.
 * @return {Promise<VisibleMemberProfile>} Sanitized member profile.
 */
export async function handleGetMemberProfile(
  request: CallableRequest<GetMemberProfileData>,
  service: GetMemberProfileService,
): Promise<VisibleMemberProfile> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar perfiles.",
    );
  }

  if (
    !request.data ||
    typeof request.data.memberId !== "string" ||
    !request.data.memberId.trim()
  ) {
    throw new HttpsError(
      "invalid-argument",
      "El socio solicitado no es válido.",
    );
  }

  try {
    return await service({
      uid: request.auth.uid,
      memberId: request.data.memberId,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "MEMBER_IDENTITY_NOT_FOUND":
    case "CALLER_MEMBER_NOT_FOUND":
      throw new HttpsError(
        "failed-precondition",
        "Tu cuenta todavía no está vinculada a un socio válido.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "No encontramos el socio solicitado.",
      );

    case "INVALID_UID":
    case "INVALID_MEMBER_ID":
      throw new HttpsError(
        "invalid-argument",
        "La solicitud de perfil no es válida.",
      );

    case "INVALID_MEMBER_DATA":
    case "INVALID_MEMBER_PROFILE_DATA":
    case "INVALID_MEMBER_ACTIVITY_DATA":
      throw new HttpsError(
        "internal",
        "El perfil solicitado contiene datos inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar el perfil.",
      );
    }
  }
}

export const getMemberProfileOperation = async (request: Parameters<typeof handleGetMemberProfile>[0]) =>
  handleGetMemberProfile(request, (input) =>
    getMemberProfileService(getFirestore(), input),
  );
