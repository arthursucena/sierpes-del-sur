import {getFirestore} from "firebase-admin/firestore";
import {type CallableRequest, HttpsError} from "firebase-functions/v2/https";
import {authorizeDriveLibraryRead} from "./authorizeDriveLibraryRead";

export const getDriveLibraryReaderOperation = async (request: CallableRequest<Record<string, unknown>>) => {
  if (!request.auth?.uid || request.auth.token.email_verified !== true) {
    throw new HttpsError(
      "unauthenticated", "Ingresá con tu cuenta verificada.",
    );
  }
  if (!request.data || typeof request.data.bookId !== "string") {
    throw new HttpsError("invalid-argument", "El libro no es válido.");
  }
  try {
    return await authorizeDriveLibraryRead(
      getFirestore(), request.auth.uid, request.data.bookId,
    );
  } catch (error) {
    if (error instanceof Error && error.message === "BOOK_NOT_AVAILABLE") {
      throw new HttpsError("not-found", "El libro no está disponible.");
    }
    if (error instanceof Error && error.message === "MEMBER_ACCESS_REQUIRED") {
      throw new HttpsError("permission-denied", "Necesitás ser socio activo.");
    }
    throw new HttpsError("internal", "No pudimos verificar tu acceso.");
  }
};
