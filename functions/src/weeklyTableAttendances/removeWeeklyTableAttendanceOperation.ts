import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  removeWeeklyTableAttendanceService,
  type RemoveWeeklyTableAttendanceResult,
} from "./removeWeeklyTableAttendanceService";

interface RemoveWeeklyTableAttendanceData {
  sessionId?: unknown;
  memberId?: unknown;
}

type AttendanceService = (input: {
  adminUid: string;
  sessionId: string;
  memberId: string;
}) => Promise<RemoveWeeklyTableAttendanceResult>;

export async function handleRemoveWeeklyTableAttendance(
  request: CallableRequest<RemoveWeeklyTableAttendanceData>,
  service: AttendanceService,
): Promise<RemoveWeeklyTableAttendanceResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para corregir una presencia.",
    );
  }

  const sessionId =
    typeof request.data?.sessionId === "string" ?
      request.data.sessionId.trim() :
      "";

  const memberId =
    typeof request.data?.memberId === "string" ?
      request.data.memberId.trim() :
      "";

  if (!sessionId || !memberId) {
    throw new HttpsError(
      "invalid-argument",
      "La sesión y el socio son obligatorios.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
      sessionId,
      memberId,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para corregir presencias.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "El socio seleccionado ya no existe.",
      );

    case "WEEKLY_TABLE_SESSION_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "La sesión seleccionada ya no existe.",
      );

    case "WEEKLY_TABLE_ATTENDANCE_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "No existe una presencia para corregir.",
      );

    case "INVALID_WEEKLY_TABLE_SESSION_ID":
    case "INVALID_MEMBER_ID":
      throw new HttpsError(
        "invalid-argument",
        "Los datos de presencia no son válidos.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos corregir la presencia.",
      );
    }
  }
}

export const removeWeeklyTableAttendanceOperation = async (request: Parameters<typeof handleRemoveWeeklyTableAttendance>[0]) =>
  handleRemoveWeeklyTableAttendance(request, (input) =>
    removeWeeklyTableAttendanceService(getFirestore(), input),
  );
