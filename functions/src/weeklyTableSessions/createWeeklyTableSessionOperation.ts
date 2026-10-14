import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  createWeeklyTableSessionService,
  type CreateWeeklyTableSessionResult,
} from "./createWeeklyTableSessionService";

interface CreateWeeklyTableSessionCallableData {
  weeklyTableId?: unknown;
  localDate?: unknown;
}

type CreateWeeklyTableSessionService = (input: {
  adminUid: string;
  weeklyTableId: string;
  localDate: string;
}) => Promise<CreateWeeklyTableSessionResult>;

function mapCreateWeeklyTableSessionError(error: unknown): never {
  if (!(error instanceof Error)) {
    throw new HttpsError(
      "internal",
      "No pudimos crear la sesión de la mesa.",
    );
  }

  switch (error.message) {
  case "ACCOUNT_NOT_FOUND":
  case "ADMIN_REQUIRED":
    throw new HttpsError(
      "permission-denied",
      "No tenés permisos para crear sesiones de mesas.",
    );

  case "WEEKLY_TABLE_NOT_FOUND":
    throw new HttpsError(
      "not-found",
      "La mesa no existe.",
    );

  case "WEEKLY_TABLE_SESSION_DATE_MISMATCH":
    throw new HttpsError(
      "failed-precondition",
      "La fecha no corresponde al día habitual de la mesa.",
    );

  case "INVALID_WEEKLY_TABLE_ID":
  case "INVALID_WEEKLY_TABLE_SESSION_DATE":
  case "INVALID_WEEKLY_TABLE":
  case "INVALID_WEEKLY_TABLE_TITLE":
  case "INVALID_WEEKLY_TABLE_SYSTEM":
  case "INVALID_WEEKLY_TABLE_GAME_MASTER":
  case "INVALID_WEEKLY_TABLE_WEEKDAY":
  case "INVALID_WEEKLY_TABLE_START_TIME":
  case "INVALID_WEEKLY_TABLE_TIME_ZONE":
    throw new HttpsError(
      "invalid-argument",
      "Los datos de la sesión no son válidos.",
    );

  case "INVALID_WEEKLY_TABLE_SESSION":
    throw new HttpsError(
      "failed-precondition",
      "La sesión guardada no es válida.",
    );

  default:
    throw new HttpsError(
      "internal",
      "No pudimos crear la sesión de la mesa.",
    );
  }
}

export async function handleCreateWeeklyTableSession(
  request: CallableRequest<CreateWeeklyTableSessionCallableData>,
  service: CreateWeeklyTableSessionService,
): Promise<CreateWeeklyTableSessionResult> {
  const uid = request.auth?.uid;

  if (!uid) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión.",
    );
  }

  if (
    typeof request.data.weeklyTableId !== "string" ||
    !request.data.weeklyTableId.trim()
  ) {
    throw new HttpsError(
      "invalid-argument",
      "La mesa es obligatoria.",
    );
  }

  if (
    typeof request.data.localDate !== "string" ||
    !request.data.localDate.trim()
  ) {
    throw new HttpsError(
      "invalid-argument",
      "La fecha es obligatoria.",
    );
  }

  try {
    return await service({
      adminUid: uid,
      weeklyTableId: request.data.weeklyTableId.trim(),
      localDate: request.data.localDate.trim(),
    });
  } catch (error: unknown) {
    return mapCreateWeeklyTableSessionError(error);
  }
}

export const createWeeklyTableSessionOperation = (request: Parameters<typeof handleCreateWeeklyTableSession>[0]) =>
  handleCreateWeeklyTableSession(request, (input) =>
    createWeeklyTableSessionService(getFirestore(), input),
  );
