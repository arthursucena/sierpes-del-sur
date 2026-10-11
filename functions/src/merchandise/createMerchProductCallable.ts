import {getFirestore} from "firebase-admin/firestore";
import {CallableRequest, HttpsError, onCall} from "firebase-functions/v2/https";

import {
  createMerchProductService,
} from "./createMerchProductService";

interface CreateMerchProductData {
  product?: unknown;
}

/**
 * Authenticates the caller and creates a product.
 * @param {CallableRequest<CreateMerchProductData>} request Request.
 * @return {Promise<{productId: string}>} Created product ID.
 */
export async function handleCreateMerchProduct(
  request: CallableRequest<CreateMerchProductData>,
) {
  if (!request.auth?.uid || request.auth.token.email_verified !== true) {
    throw new HttpsError(
      "unauthenticated",
      "Tenés que iniciar sesión con un correo verificado.",
    );
  }

  const candidate = request.data?.product;

  if (
    !candidate ||
    typeof candidate !== "object" ||
    Array.isArray(candidate)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Los datos del producto no son válidos.",
    );
  }

  try {
    return await createMerchProductService(
      getFirestore(),
      request.auth.uid,
      candidate,
    );
  } catch (error: unknown) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ADMIN_REQUIRED") {
      throw new HttpsError(
        "permission-denied",
        "No tenés permisos para administrar productos.",
      );
    }

    if (code === "INVALID_MERCH_PRODUCT") {
      throw new HttpsError(
        "invalid-argument",
        "Revisá los datos del producto.",
      );
    }

    throw new HttpsError(
      "internal",
      "No pudimos guardar el producto.",
    );
  }
}

export const createMerchProduct = onCall(handleCreateMerchProduct);
