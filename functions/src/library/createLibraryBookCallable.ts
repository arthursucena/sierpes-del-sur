import {getFirestore} from "firebase-admin/firestore";
import {CallableRequest, HttpsError, onCall} from "firebase-functions/v2/https";

import {
  createLibraryBookService,
  type LibraryBookInput,
} from "./createLibraryBookService";

interface CreateLibraryBookData {
  book?: unknown;
}

/** Validates the callable request and creates a library book. */
export async function handleCreateLibraryBook(
  request: CallableRequest<CreateLibraryBookData>,
) {
  if (!request.auth?.uid || request.auth.token.email_verified !== true) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión con un correo verificado.",
    );
  }

  const candidate = request.data?.book;

  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
    throw new HttpsError(
      "invalid-argument",
      "Los datos del libro no son válidos.",
    );
  }

  const data = candidate as Record<string, unknown>;
  const allowedKeys = [
    "title", "system", "category", "description", "author",
    "language", "coverUrl", "officialUrl", "access", "published",
  ];

  if (
    Object.keys(data).some((key) => !allowedKeys.includes(key)) ||
    typeof data.title !== "string" ||
    typeof data.system !== "string" ||
    typeof data.category !== "string" ||
    typeof data.description !== "string" ||
    typeof data.author !== "string" ||
    typeof data.language !== "string" ||
    (data.coverUrl !== null && typeof data.coverUrl !== "string") ||
    (data.officialUrl !== null && typeof data.officialUrl !== "string") ||
    !["catalog", "public", "members"].includes(data.access as string) ||
    typeof data.published !== "boolean"
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Los datos del libro no son válidos.",
    );
  }

  try {
    return await createLibraryBookService(
      getFirestore(),
      request.auth.uid,
      data as unknown as LibraryBookInput,
    );
  } catch (error: unknown) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ADMIN_REQUIRED") {
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para administrar la biblioteca.",
      );
    }

    if (code === "INVALID_LIBRARY_BOOK") {
      throw new HttpsError(
        "invalid-argument",
        "Revisá los datos del libro.",
      );
    }

    throw new HttpsError(
      "internal",
      "No pudimos guardar el libro.",
    );
  }
}

export const createLibraryBook = onCall(handleCreateLibraryBook);
