import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  cancelTableReservationService,
  type CancelTableReservationResult,
} from "./cancelTableReservationService";

interface CancelTableReservationData {
  reservationId?: unknown;
}

type CancellationService = (input: {
  reservationId: string;
  adminUid: string;
}) => Promise<CancelTableReservationResult>;

/**
 * Handles the callable boundary for cancelling a table reservation.
 *
 * The caller supplies only the reservation id. Administrative authority
 * comes from the authenticated uid and is revalidated by the trusted service.
 *
 * @param {CallableRequest<CancelTableReservationData>} request
 * Callable request.
 * @param {CancellationService} service Trusted cancellation service.
 * @return {Promise<CancelTableReservationResult>} Cancellation result.
 */
export async function handleCancelTableReservation(
  request: CallableRequest<CancelTableReservationData>,
  service: CancellationService,
): Promise<CancelTableReservationResult> {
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

    case "INVALID_RESERVATION_ID":
      throw new HttpsError(
        "invalid-argument",
        "La reserva seleccionada no es válida.",
      );

    case "INVALID_RESERVATION":
    case "INVALID_WEEKLY_TABLE":
    case "INVALID_WEEKLY_TABLE_CONFIRMED_COUNT":
      throw new HttpsError(
        "failed-precondition",
        "Los datos de la reserva o de la mesa son inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos cancelar la reserva.",
      );
    }
  }
}

export const cancelTableReservationOperation = async (request: Parameters<typeof handleCancelTableReservation>[0]) =>
  handleCancelTableReservation(request, (input) =>
    cancelTableReservationService(getFirestore(), input),
  );
