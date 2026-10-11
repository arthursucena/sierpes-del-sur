import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {getStorage} from "firebase-admin/storage";
import {CallableRequest, HttpsError, onCall} from "firebase-functions/v2/https";

interface AttachLibraryPdfRequest {
  bookId: string;
}

/** Confirms the uploaded PDF exists before linking it to a library book. */
export async function handleAttachLibraryPdf(
  request: CallableRequest<AttachLibraryPdfRequest>,
) {
  const uid = request.auth?.uid;

  if (!uid || request.auth?.token.email_verified !== true) {
    throw new HttpsError("unauthenticated", "Iniciá sesión con un correo verificado.");
  }

  const data = request.data;

  if (!data || typeof data !== "object" || Array.isArray(data) ||
      Object.keys(data).length !== 1 ||
      typeof data.bookId !== "string" ||
      !/^[A-Za-z0-9_-]{1,150}$/.test(data.bookId)) {
    throw new HttpsError("invalid-argument", "Identificador inválido.");
  }

  const db = getFirestore();
  const account = await db.collection("accounts").doc(uid).get();

  if (!account.exists || account.get("role") !== "admin") {
    throw new HttpsError("permission-denied", "Se requiere acceso administrativo.");
  }

  const bookRef = db.collection("libraryBooks").doc(data.bookId);
  const book = await bookRef.get();

  if (!book.exists) {
    throw new HttpsError("not-found", "El libro no existe.");
  }

  const path = `libraryBooks/${data.bookId}/source.pdf`;
  const file = getStorage().bucket().file(path);

  let metadata;

  try {
    const [exists] = await file.exists();

    if (!exists) {
      throw new HttpsError("not-found", "El PDF todavía no está en Storage.");
    }

    [metadata] = await file.getMetadata();
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal", "No pudimos verificar el archivo.");
  }

  const size = Number(metadata.size);

  if (!Number.isFinite(size) || size <= 0 || size > 209715200 ||
      metadata.contentType !== "application/pdf") {
    throw new HttpsError("failed-precondition", "El PDF no cumple los requisitos.");
  }

  await bookRef.update({
    pdf: {
      path,
      size,
      contentType: "application/pdf",
      generation: String(metadata.generation ?? ""),
      uploadedAt: FieldValue.serverTimestamp(),
    },
    updatedAt: FieldValue.serverTimestamp(),
  });

  return {attached: true, size};
}

export const attachLibraryPdf = onCall(handleAttachLibraryPdf);
