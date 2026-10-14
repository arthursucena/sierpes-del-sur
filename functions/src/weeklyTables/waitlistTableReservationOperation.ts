import {getFirestore} from "firebase-admin/firestore";
import {CallableRequest, HttpsError} from "firebase-functions/v2/https";

import {
  waitlistTableReservationService,
  type WaitlistTableReservationResult,
} from "./waitlistTableReservationService";

interface WaitlistTableReservationData {
  reservationId?: unknown;
}

type WaitlistService = (input: {
  reservationId: string;
  adminUid: string;
}) => Promise<WaitlistTableReservationResult>;

/**
 * Handles the callable boundary for moving a reservation to the waiting list.
 *
 * The caller supplies only the reservation id. Administrative authority
 * comes from the authenticated uid and is revalidated by the trusted service.
 *
 * @param {CallableRequest<WaitlistTableReservationData>} request
 * Callable request.
 * @param {WaitlistService} service Trusted waiting-list service.
 * @return {Promise<WaitlistTableReservationResult>} Waiting-list result.
 */
export async function handleWaitlistTableReservation(
  request: CallableRequest<WaitlistTableReservationData>,
  service: WaitlistService,
): Promise<WaitlistTableReservationResult> {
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

    case "RESERVATION_NOT_WAITLISTABLE":
      throw new HttpsError(
        "failed-precondition",
        "La reserva no se puede enviar a lista de espera en su estado actual.",
      );

    case "INVALID_RESERVATION_ID":
      throw new HttpsError(
        "invalid-argument",
        "La reserva seleccionada no es válida.",
      );

    case "INVALID_RESERVATION":
      throw new HttpsError(
        "failed-precondition",
        "Los datos de la reserva son inconsistentes.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos enviar la reserva a la lista de espera.",
      );
    }
  }
}

export const waitlistTableReservationOperation = async (request: Parameters<typeof handleWaitlistTableReservation>[0]) =>
  handleWaitlistTableReservation(request, (input) =>
    waitlistTableReservationService(getFirestore(), input),
  );
