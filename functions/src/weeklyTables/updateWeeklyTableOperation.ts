import {validateTableDescription} from "./updateWeeklyTable";
import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import type {WeeklyTableUpdate} from "./updateWeeklyTable";
import {
  updateWeeklyTableService,
  UpdateWeeklyTableResult,
} from "./updateWeeklyTableService";

interface UpdateWeeklyTableCallableData {
  weeklyTableId?: unknown;
  update?: unknown;
}

type UpdateWeeklyTableService = (input: {
  weeklyTableId: string;
  adminUid: string;
  update: WeeklyTableUpdate;
}) => Promise<UpdateWeeklyTableResult>;

/**
 * Maps trusted update errors to callable-safe Firebase errors.
 *
 * @param {unknown} error Trusted service error.
 */
function mapUpdateWeeklyTableError(error: unknown): never {
  if (!(error instanceof Error)) {
    throw new HttpsError(
      "internal",
      "No pudimos actualizar la mesa.",
    );
  }

  switch (error.message) {
  case "ACCOUNT_NOT_FOUND":
  case "ADMIN_REQUIRED":
    throw new HttpsError(
      "permission-denied",
      "No tenés permisos para actualizar mesas.",
    );

  case "WEEKLY_TABLE_NOT_FOUND":
    throw new HttpsError(
      "not-found",
      "La mesa no existe.",
    );

  case "CAPACITY_BELOW_CONFIRMED_COUNT":
    throw new HttpsError(
      "failed-precondition",
      "La capacidad no puede ser menor a las reservas confirmadas.",
    );

  case "INVALID_WEEKLY_TABLE_ID":
  case "INVALID_WEEKLY_TABLE_TITLE":
  case "INVALID_WEEKLY_TABLE_SYSTEM":
  case "INVALID_WEEKLY_TABLE_GAME_MASTER":
  case "INVALID_WEEKLY_TABLE_WEEKDAY":
  case "INVALID_WEEKLY_TABLE_START_TIME":
  case "INVALID_WEEKLY_TABLE_TIME_ZONE":
  case "INVALID_WEEKLY_TABLE_CAPACITY":
  case "INVALID_WEEKLY_TABLE_BEGINNER_FRIENDLY":
  case "INVALID_WEEKLY_TABLE_DESCRIPTION":
  case "INVALID_WEEKLY_TABLE_STATUS":
  case "INVALID_CONFIRMED_COUNT":
    throw new HttpsError(
      "invalid-argument",
      "Los datos de la mesa no son válidos.",
    );

  default:
    throw new HttpsError(
      "internal",
      "No pudimos actualizar la mesa.",
    );
  }
}

/**
 * Handles the trusted weekly-table update callable boundary.
 *
 * Authentication identity is derived exclusively from Firebase Auth.
 *
 * @param {CallableRequest<UpdateWeeklyTableCallableData>} request Request.
 * @param {UpdateWeeklyTableService} service Injectable trusted service.
 * @return {Promise<UpdateWeeklyTableResult>} Update result.
 */
export async function handleUpdateWeeklyTable(
  request: CallableRequest<UpdateWeeklyTableCallableData>,
  service: UpdateWeeklyTableService,
): Promise<UpdateWeeklyTableResult> {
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
    !request.data.update ||
    typeof request.data.update !== "object" ||
    Array.isArray(request.data.update)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Los datos de la mesa son obligatorios.",
    );
  }

  const candidate = request.data.update as Record<string, unknown>;

  const {
    title,
    system,
    gameMasterName,
    weekday,
    startsAt,
    timeZone,
    locationName,
    capacity,
    beginnerFriendly,
    status,
  } = candidate;

  if (
    typeof title !== "string" ||
    typeof system !== "string" ||
    typeof gameMasterName !== "string" ||
    typeof weekday !== "number" ||
    typeof startsAt !== "string" ||
    typeof timeZone !== "string" ||
    (
      locationName !== undefined &&
      typeof locationName !== "string"
    ) ||
    typeof capacity !== "number" ||
    typeof beginnerFriendly !== "boolean" ||
    (status !== "open" && status !== "paused")
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Los datos de la mesa no son válidos.",
    );
  }

  let description: Partial<WeeklyTableUpdate>;
  try {
    description = validateTableDescription(candidate);
  } catch {
    throw new HttpsError(
      "invalid-argument", "La descripción de la mesa no es válida.",
    );
  }
  const update: WeeklyTableUpdate = {
    ...description,
    title,
    system,
    gameMasterName,
    weekday,
    startsAt,
    timeZone,
    ...(typeof locationName === "string" ? {locationName} : {}),
    capacity,
    beginnerFriendly,
    status,
  };

  try {
    return await service({
      weeklyTableId: request.data.weeklyTableId.trim(),
      adminUid: uid,
      update,
    });
  } catch (error: unknown) {
    return mapUpdateWeeklyTableError(error);
  }
}

export const updateWeeklyTableOperation = (request: Parameters<typeof handleUpdateWeeklyTable>[0]) =>
  handleUpdateWeeklyTable(request, (input) =>
    updateWeeklyTableService(getFirestore(), input),
  );
