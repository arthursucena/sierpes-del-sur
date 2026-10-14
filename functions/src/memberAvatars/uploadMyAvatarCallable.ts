import {getFirestore} from "firebase-admin/firestore";
import {
  CallableRequest,
  HttpsError,
  onCall,
} from "firebase-functions/v2/https";
import {
  uploadMyAvatarService,
  type UploadMyAvatarResult,
} from "./uploadMyAvatarService";

type UploadService = (input: {
  uid: string;
  data: unknown;
}) => Promise<UploadMyAvatarResult>;

export async function handleUploadMyAvatar(
  request: CallableRequest<unknown>,
  service: UploadService,
): Promise<UploadMyAvatarResult> {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión para subir tu foto.",
    );
  }

  try {
    return await service({
      uid: request.auth.uid,
      data: request.data,
    });
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (error instanceof Error && error.message === "STORAGE_MIGRATION_REQUIRED") {
      throw new HttpsError("unavailable", "La foto anterior necesita migrarse al almacenamiento externo.");
    }
    const code = error instanceof Error ? error.message : "";

    switch (code) {
    case "INVALID_AVATAR_REQUEST":
    case "INVALID_AVATAR_IMAGE":
      throw new HttpsError(
        "invalid-argument",
        "La imagen no es válida.",
      );

    case "ACCOUNT_NOT_FOUND":
    case "MEMBER_IDENTITY_REQUIRED":
      throw new HttpsError(
        "permission-denied",
        "Tu cuenta no tiene una identidad de socio válida.",
      );

    case "AVATAR_ACCESS_DENIED":
      throw new HttpsError(
        "permission-denied",
        "Tu membresía debe estar activa para actualizar tu foto.",
      );

    case "MEMBER_NOT_FOUND":
      throw new HttpsError(
        "failed-precondition",
        "No encontramos el socio vinculado a tu cuenta.",
      );

    case "AVATAR_VERSION_CONFLICT":
      throw new HttpsError(
        "aborted",
        "Tu foto cambió. Actualizá el perfil e intentá nuevamente.",
      );

    default:
      throw new HttpsError(
        "internal",
        "No pudimos guardar tu foto.",
      );
    }
  }
}

export const uploadMyAvatar = onCall(
  {
    memory: "512MiB",
    timeoutSeconds: 120,
    maxInstances: 5,
  },
  async (request) =>
    handleUploadMyAvatar(request, (input) =>
      uploadMyAvatarService(getFirestore(), input),
    ),
);
