import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  listWeeklyTableSessionsService,
} from "./listWeeklyTableSessionsService";
import {
  type WeeklyTableSession,
} from "./weeklyTableSession";

type SessionListService = (input: {
  adminUid: string;
}) => Promise<WeeklyTableSession[]>;

export async function handleListWeeklyTableSessions(
  request: CallableRequest<unknown>,
  service: SessionListService,
): Promise<WeeklyTableSession[]> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar sesiones de mesas.",
    );
  }

  try {
    return await service({
      adminUid: request.auth.uid,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para consultar sesiones de mesas.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos consultar las sesiones de mesas.",
      );
    }
  }
}

export const listWeeklyTableSessionsOperation = async (request: Parameters<typeof handleListWeeklyTableSessions>[0]) =>
  handleListWeeklyTableSessions(request, (input) =>
    listWeeklyTableSessionsService(getFirestore(), input),
  );
