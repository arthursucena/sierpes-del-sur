import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  listWeeklyTableSessionAttendancesService,
  type WeeklyTableSessionAttendanceResult,
} from "./listWeeklyTableSessionAttendancesService";

interface ListWeeklyTableSessionAttendancesData {
  sessionId?: unknown;
}

type AttendanceListService = (input: {
  adminUid: string;
  sessionId: string;
}) => Promise<WeeklyTableSessionAttendanceResult[]>;

export async function handleListWeeklyTableSessionAttendances(
  request: CallableRequest<ListWeeklyTableSessionAttendancesData>,
  service: AttendanceListService,
): Promise<WeeklyTableSessionAttendanceResult[]> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar asistencias.",
    );
  }

  const sessionId =
    typeof request.data?.sessionId === "string" ?
      request.data.sessionId.trim() :
      "";

  if (!sessionId) {
    throw new HttpsError(
      "invalid-argument",
      "La sesión no es válida.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
      sessionId,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para consultar asistencias.",
      );

    case "INVALID_WEEKLY_TABLE_SESSION_ID":
      throw new HttpsError(
        "invalid-argument",
        "La sesión no es válida.",
      );

    case "WEEKLY_TABLE_SESSION_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "La sesión no existe.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar las asistencias.",
      );
    }
  }
}

export const listWeeklyTableSessionAttendancesOperation = async (request: Parameters<typeof handleListWeeklyTableSessionAttendances>[0]) =>
  handleListWeeklyTableSessionAttendances(request, (input) =>
    listWeeklyTableSessionAttendancesService(getFirestore(), input),
  );
