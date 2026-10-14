import {getFirestore} from "firebase-admin/firestore";
import {CallableRequest, HttpsError} from "firebase-functions/v2/https";

import {
  confirmTableReservationService,
  type ConfirmTableReservationResult,
} from "./confirmTableReservationService";

interface ConfirmTableReservationData {
  reservationId?: unknown;
}

type ConfirmationService = (input: {
  reservationId: string;
  adminUid: string;
}) => Promise<ConfirmTableReservationResult>;

/**
 * Handles the callable boundary for confirming a table reservation.
 *
 * The caller supplies only the reservation id. Administrative authority
 * is derived from the authenticated uid and verified by the trusted service.
 *
 * @param {CallableRequest<ConfirmTableReservationData>} request
 * Callable request.
 * @param {ConfirmationService} service Trusted confirmation service.
 * @return {Promise<ConfirmTableReservationResult>} Confirmation result.
 */
export async function handleConfirmTableReservation(
  request: CallableRequest<ConfirmTableReservationData>,
  service: ConfirmationService,
): Promise<ConfirmTableReservationResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para administrar reservas.",
    );
  }

  if (
    typeof request.data?.reservationId !== "string" ||
    !request.data.reservationId.trim()
  ) {
    throw new HttpsError(
      "invalid-argument",
      "La reserva seleccionada no es válida.",
    );
  }

  try {
    return await service({
      reservationId: request.data.reservationId.trim(),
      adminUid: request.auth.uid,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "ADMIN_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para administrar reservas.",
      );

    case "RESERVATION_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "La reserva ya no existe.",
      );

    case "WEEKLY_TABLE_NOT_FOUND":
      throw new HttpsError(
        "not-found",
        "La mesa asociada ya no existe.",
      );

    case "WEEKLY_TABLE_FULL":
      throw new HttpsError(
        "resource-exhausted",
        "La mesa ya no tiene lugares disponibles.",
      );

    case "RESERVATION_NOT_CONFIRMABLE":
      throw new HttpsError(
        "failed-precondition",
        "La reserva no se puede confirmar en su estado actual.",
      );

    case "INVALID_RESERVATION_ID":
      throw new HttpsError(
        "invalid-argument",
        "La reserva seleccionada no es válida.",
      );

    case "INVALID_RESERVATION":
    case "INVALID_WEEKLY_TABLE":
    case "INVALID_WEEKLY_TABLE_CAPACITY_STATE":
      throw new HttpsError(
        "failed-precondition",
        "Los datos de la reserva o de la mesa son inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos confirmar la reserva.",
      );
    }
  }
}

export const confirmTableReservationOperation = async (request: Parameters<typeof handleConfirmTableReservation>[0]) =>
  handleConfirmTableReservation(request, (input) =>
    confirmTableReservationService(getFirestore(), input),
  );
