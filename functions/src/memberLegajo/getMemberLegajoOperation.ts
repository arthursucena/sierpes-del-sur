import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  getMemberLegajoService,
  type MemberLegajo,
} from "./getMemberLegajoService";

interface GetMemberLegajoData {
  memberId?: unknown;
}

type MemberLegajoService = (input: {
  adminUid: string;
  memberId: string;
}) => Promise<MemberLegajo>;

export async function handleGetMemberLegajo(
  request: CallableRequest<GetMemberLegajoData>,
  service: MemberLegajoService,
): Promise<MemberLegajo> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar el legajo.",
    );
  }

  const memberId =
    typeof request.data?.memberId === "string" ?
      request.data.memberId.trim() :
      "";

  if (!memberId) {
    throw new HttpsError(
      "invalid-argument",
      "El socio no es válido.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
      memberId,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para consultar el legajo.",
      );

    case "INVALID_MEMBER_ID":
      throw new HttpsError(
        "invalid-argument",
        "El socio no es válido.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "No encontramos al socio.",
      );

    case "INVALID_MEMBER_DATA":
    case "INVALID_MEMBER_ACTIVITY_DATA":
      throw new HttpsError(
        "internal",
        "El legajo contiene datos inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar el legajo.",
      );
    }
  }
}

export const getMemberLegajoOperation = async (request: Parameters<typeof handleGetMemberLegajo>[0]) =>
  handleGetMemberLegajo(request, (input) =>
    getMemberLegajoService(getFirestore(), input),
  );
