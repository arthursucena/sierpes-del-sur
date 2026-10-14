import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  type MemberDirectoryEntry,
} from "./memberDirectoryProjection";
import {
  listMemberProfilesService,
} from "./listMemberProfilesService";

type ListMemberProfilesService = (input: {
  uid: string;
}) => Promise<MemberDirectoryEntry[]>;

/**
 * Handles the private member directory callable.
 *
 * @param {CallableRequest<unknown>} request Callable request.
 * @param {ListMemberProfilesService} service Trusted directory service.
 * @return {Promise<MemberDirectoryEntry[]>} Sanitized member directory.
 */
export async function handleListMemberProfiles(
  request: CallableRequest<unknown>,
  service: ListMemberProfilesService,
): Promise<MemberDirectoryEntry[]> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar socios.",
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
    case "CALLER_MEMBER_NOT_FOUND":
      throw new HttpsError(
        "failed-precondition",
        "Tu cuenta todavía no está vinculada a un socio válido.",
      );

    case "INVALID_UID":
      throw new HttpsError(
        "invalid-argument",
        "La solicitud de socios no es válida.",
      );

    case "INVALID_MEMBER_DATA":
    case "INVALID_MEMBER_PROFILE_DATA":
      throw new HttpsError(
        "internal",
        "El directorio de socios contiene datos inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar los socios.",
      );
    }
  }
}

export const listMemberProfilesOperation = async (request: Parameters<typeof handleListMemberProfiles>[0]) =>
  handleListMemberProfiles(request, (input) =>
    listMemberProfilesService(getFirestore(), input),
  );
