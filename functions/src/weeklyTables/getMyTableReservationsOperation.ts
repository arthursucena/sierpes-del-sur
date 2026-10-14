import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
} from "firebase-functions/v2/https";

import {
  getMyTableReservationsService,
  type MyTableReservation,
} from "./getMyTableReservationsService";

type ReservationService = (
  input: {uid: string},
) => Promise<MyTableReservation[]>;

/**
 * Handles the callable boundary for reading the caller's reservations.
 *
 * @param {CallableRequest<unknown>} request Callable request.
 * @param {ReservationService} service Trusted reservation service.
 * @return {Promise<MyTableReservation[]>} Active reservations.
 */
export async function handleGetMyTableReservations(
  request: CallableRequest<unknown>,
  service: ReservationService,
): Promise<MyTableReservation[]> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para consultar tus reservas.",
    );
  }

  try {
    return await service({
      uid: request.auth.uid,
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

    case "INVALID_UID":
      throw new HttpsError(
        "invalid-argument",
        "La identidad de la cuenta no es válida.",
      );

    default:
      throw new HttpsError("internal", "No pudimos consultar tus reservas.");
    }
  }
}

export const getMyTableReservationsOperation = async (request: Parameters<typeof handleGetMyTableReservations>[0]) =>
  handleGetMyTableReservations(request, (input) =>
    getMyTableReservationsService(getFirestore(), input),
  );
