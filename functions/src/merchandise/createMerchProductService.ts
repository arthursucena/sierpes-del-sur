import {FieldValue, Firestore} from "firebase-admin/firestore";

export interface MerchVariantInput {
  id: string;
  label: string;
  sku?: string;
  priceARS: number;
  stock: number;
  active: boolean;
}

export interface MerchProductInput {
  slug: string;
  name: string;
  description: string;
  category: string;
  imageUrls: string[];
  status: "draft" | "published" | "archived";
  featured: boolean;
  variants: MerchVariantInput[];
}

/**
 * Checks a text field.
 * @param {unknown} value Input value.
 * @param {number} maxLength Maximum length.
 * @param {boolean} required Whether text is required.
 * @return {boolean} Whether the value is valid.
 */
function validText(
  value: unknown,
  maxLength: number,
  required = false,
): value is string {
  return typeof value === "string" &&
    value.trim().length <= maxLength &&
    (!required || value.trim().length > 0);
}

/**
 * Checks an HTTPS image URL.
 * @param {unknown} value Input value.
 * @return {boolean} Whether the URL is valid.
 */
function validImageUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);

    return url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      value.length <= 2000;
  } catch {
    return false;
  }
}

/**
 * Validates a product variant.
 * @param {unknown} value Input value.
 * @return {boolean} Whether the variant is valid.
 */
function validVariant(value: unknown): value is MerchVariantInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const variant = value as Record<string, unknown>;
  const keys = Object.keys(variant);

  if (keys.some((key) => ![
    "id", "label", "sku", "priceARS", "stock", "active",
  ].includes(key))) {
    return false;
  }

  return validText(variant.id, 80, true) &&
    validText(variant.label, 120, true) &&
    (variant.sku === undefined ||
      validText(variant.sku, 100)) &&
    typeof variant.priceARS === "number" &&
    Number.isSafeInteger(variant.priceARS) &&
    variant.priceARS >= 0 &&
    typeof variant.stock === "number" &&
    Number.isSafeInteger(variant.stock) &&
    variant.stock >= 0 &&
    typeof variant.active === "boolean";
}

/**
 * Validates a merchandise product.
 * @param {unknown} value Input value.
 * @return {boolean} Whether the product is valid.
 */
export function validMerchProduct(
  value: unknown,
): value is MerchProductInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const product = value as Record<string, unknown>;
  const keys = Object.keys(product);

  if (keys.some((key) => ![
    "slug", "name", "description", "category",
    "imageUrls", "status", "featured", "variants",
  ].includes(key))) {
    return false;
  }

  if (
    !validText(product.slug, 120, true) ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug) ||
    !validText(product.name, 160, true) ||
    !validText(product.description, 5000) ||
    !validText(product.category, 100, true) ||
    !["draft", "published", "archived"].includes(
      product.status as string,
    ) ||
    typeof product.featured !== "boolean" ||
    !Array.isArray(product.imageUrls) ||
    product.imageUrls.length > 10 ||
    !product.imageUrls.every(validImageUrl) ||
    !Array.isArray(product.variants) ||
    product.variants.length === 0 ||
    product.variants.length > 100 ||
    !product.variants.every(validVariant)
  ) {
    return false;
  }

  const variantIds = product.variants.map(
    (variant: MerchVariantInput) => variant.id,
  );

  return new Set(variantIds).size === variantIds.length;
}

/**
 * Creates a product after checking administrator access.
 * @param {Firestore} db Firestore instance.
 * @param {string} adminUid Administrator UID.
 * @param {unknown} input Product data.
 * @return {Promise<{productId: string}>} Created product ID.
 */
export async function createMerchProductService(
  db: Firestore,
  adminUid: string,
  input: unknown,
): Promise<{productId: string}> {
  if (!adminUid.trim()) {
    throw new Error("UNAUTHENTICATED");
  }

  if (!validMerchProduct(input)) {
    throw new Error("INVALID_MERCH_PRODUCT");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const productRef = db.collection("merchProducts").doc();

  return db.runTransaction(async (transaction) => {
    const account = await transaction.get(accountRef);

    if (!account.exists || account.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    transaction.create(productRef, {
      slug: input.slug,
      name: input.name.trim(),
      description: input.description.trim(),
      category: input.category.trim(),
      imageUrls: input.imageUrls,
      status: input.status,
      featured: input.featured,
      variants: input.variants,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {productId: productRef.id};
  });
}
