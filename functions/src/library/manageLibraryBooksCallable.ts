import {getFirestore} from "firebase-admin/firestore";
import {CallableRequest, HttpsError, onCall} from "firebase-functions/v2/https";
import {
  manageLibraryBooksService,
  type ManageLibraryRequest,
} from "./manageLibraryBooksService";

const allowedKeys = ["action", "bookId", "book", "published"];
const bookKeys = [
  "title", "system", "category", "description", "author",
  "language", "coverUrl", "officialUrl", "access", "published",
];

/** Validates and dispatches administrator library operations. */
export async function handleManageLibraryBooks(
  request: CallableRequest<ManageLibraryRequest>,
) {
  if (!request.auth?.uid || request.auth.token.email_verified !== true) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión con un correo verificado.",
    );
  }

  const data = request.data;

  if (!data || typeof data !== "object" || Array.isArray(data) ||
    Object.keys(data).some((key) => !allowedKeys.includes(key)) ||
    !["list", "update", "publish", "delete"].includes(data.action)) {
    throw new HttpsError("invalid-argument", "Solicitud inválida.");
  }

  if (data.action === "update") {
    const book = data.book;
    if (!book || typeof book !== "object" || Array.isArray(book) ||
      Object.keys(book).some((key) => !bookKeys.includes(key))) {
      throw new HttpsError("invalid-argument", "Datos del libro inválidos.");
    }
  }

  try {
    return await manageLibraryBooksService(
      getFirestore(),
      request.auth.uid,
      data,
    );
  } catch (error: unknown) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ADMIN_REQUIRED") {
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para administrar la biblioteca.",
      );
    }

    if (code === "BOOK_NOT_FOUND") {
      throw new HttpsError("not-found", "El libro ya no existe.");
    }

    if ([
      "INVALID_BOOK_ID",
      "INVALID_LIBRARY_BOOK",
      "INVALID_PUBLICATION",
      "INVALID_ACTION",
    ].includes(code)) {
      throw new HttpsError("invalid-argument", "Revisá los datos enviados.");
    }

    throw new HttpsError("internal", "No pudimos completar la operación.");
  }
}

export const manageLibraryBooks = onCall(handleManageLibraryBooks);
