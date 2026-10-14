import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  recordWeeklyTableAttendanceService,
  type RecordWeeklyTableAttendanceResult,
} from "./recordWeeklyTableAttendanceService";

interface RecordWeeklyTableAttendanceData {
  sessionId?: unknown;
  memberId?: unknown;
}

type AttendanceService = (input: {
  adminUid: string;
  sessionId: string;
  memberId: string;
  source: "manual";
}) => Promise<RecordWeeklyTableAttendanceResult>;

export async function handleRecordWeeklyTableAttendance(
  request: CallableRequest<RecordWeeklyTableAttendanceData>,
  service: AttendanceService,
): Promise<RecordWeeklyTableAttendanceResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para registrar una presencia.",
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
      source: "manual",
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para registrar presencias.",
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

    case "WEEKLY_TABLE_SESSION_CANCELLED":
      throw new HttpsError(
        "failed-precondition",
        "No se puede registrar presencia en una sesión cancelada.",
      );

    case "INVALID_WEEKLY_TABLE_SESSION_ID":
    case "INVALID_MEMBER_ID":
    case "INVALID_WEEKLY_TABLE_ATTENDANCE_SOURCE":
      throw new HttpsError(
        "invalid-argument",
        "Los datos de presencia no son válidos.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos registrar la presencia.",
      );
    }
  }
}

export const recordWeeklyTableAttendanceOperation = async (request: Parameters<typeof handleRecordWeeklyTableAttendance>[0]) =>
  handleRecordWeeklyTableAttendance(request, (input) =>
    recordWeeklyTableAttendanceService(getFirestore(), input),
  );
