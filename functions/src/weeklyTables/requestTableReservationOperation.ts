import {getFirestore} from "firebase-admin/firestore";
import {CallableRequest, HttpsError} from "firebase-functions/v2/https";

import {
  requestTableReservationService,
  type RequestTableReservationResult,
} from "./requestTableReservationService";

interface RequestTableReservationData {
  weeklyTableId?: unknown;
}

type ReservationService = (input: {
  weeklyTableId: string;
  identity: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}) => Promise<RequestTableReservationResult>;

/**
 * Handles the callable boundary for requesting a weekly table reservation.
 *
 * @param {CallableRequest<RequestTableReservationData>} request
 * Callable request.
 * @param {ReservationService} service Trusted reservation service.
 * @return {Promise<RequestTableReservationResult>} Reservation result.
 */
export async function handleRequestTableReservation(
  request: CallableRequest<RequestTableReservationData>,
  service: ReservationService,
): Promise<RequestTableReservationResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para reservar una mesa.",
    );
  }

  const email = request.auth.token.email;
  const emailVerified = request.auth.token.email_verified === true;

  if (typeof email !== "string" || !emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "Tenés que verificar tu correo antes de reservar.",
    );
  }

  if (
    typeof request.data?.weeklyTableId !== "string" ||
    !request.data.weeklyTableId.trim()
  ) {
    throw new HttpsError(
      "invalid-argument",
      "La mesa seleccionada no es válida.",
    );
  }

  try {
    return await service({
      weeklyTableId: request.data.weeklyTableId.trim(),
      identity: {
        uid: request.auth.uid,
        email,
        emailVerified: true,
      },
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "ACCOUNT_NOT_FOUND":
    case "MEMBER_IDENTITY_NOT_FOUND":
      throw new HttpsError(
        "failed-precondition",
        "Tu cuenta todavía no está vinculada a un socio.",
      );

    case "WEEKLY_TABLE_NOT_FOUND":
      throw new HttpsError("not-found", "La mesa ya no existe.");

    case "WEEKLY_TABLE_NOT_OPEN":
      throw new HttpsError(
        "failed-precondition",
        "La mesa no está disponible para nuevas solicitudes.",
      );

    case "INVALID_WEEKLY_TABLE_ID":
      throw new HttpsError(
        "invalid-argument",
        "La mesa seleccionada no es válida.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos registrar la solicitud de reserva.",
      );
    }
  }
}

export const requestTableReservationOperation = async (request: Parameters<typeof handleRequestTableReservation>[0]) =>
  handleRequestTableReservation(request, (input) =>
    requestTableReservationService(getFirestore(), input),
  );
