import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
  onCall,
} from "firebase-functions/v2/https";

import {
  getMemberAvatarService,
  type MemberAvatarResult,
} from "./getMemberAvatarService";

type AvatarReadService = (input: {
  uid: string;
  memberId: string;
}) => Promise<MemberAvatarResult | null>;

export async function handleGetMemberAvatar(
  request: CallableRequest<unknown>,
  service: AvatarReadService,
): Promise<MemberAvatarResult | null> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar fotos.",
    );
  }

  const data = request.data;

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    Object.keys(data).length !== 1 ||
    !Object.prototype.hasOwnProperty.call(data, "memberId") ||
    typeof (data as {memberId?: unknown}).memberId !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(
      (data as {memberId: string}).memberId,
    )
  ) {
    throw new HttpsError(
      "invalid-argument",
      "El socio solicitado no es válido.",
    );
  }

  try {
    return await service({
      uid: request.auth.uid,
      memberId: (data as {memberId: string}).memberId,
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof Error && error.message === "STORAGE_MIGRATION_REQUIRED") {
      throw new HttpsError("unavailable", "La foto anterior necesita migrarse al almacenamiento externo.");
    }
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "INVALID_MEMBER_ID":
      throw new HttpsError(
        "invalid-argument",
        "El socio solicitado no es válido.",
      );

    case "UNAUTHENTICATED":
    case "ACCOUNT_NOT_FOUND":
    case "MEMBER_IDENTITY_REQUIRED":
    case "AVATAR_ACCESS_DENIED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permiso para consultar esta foto.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "No encontramos el socio solicitado.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar la foto.",
      );
    }
  }
}

export const getMemberAvatar = onCall(
  {
    memory: "256MiB",
    maxInstances: 5,
  },
  async (request) =>
    handleGetMemberAvatar(request, (input) =>
      getMemberAvatarService(getFirestore(), input),
    ),
);
