import type { MerchProduct, MerchProductVariant } from '../types/shop';
import { validateProduct } from './shopValidation';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('INVALID_PRODUCT');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('INVALID_PRODUCT');
  return value;
}
function variant(value: unknown): MerchProductVariant {
  const data = record(value);
  if (
    typeof data.active !== 'boolean' ||
    typeof data.stock !== 'number' ||
    typeof data.priceARS !== 'number'
  ) {
    throw new Error('INVALID_PRODUCT');
  }
  return {
    id: text(data.id),
    label: text(data.label),
    active: data.active,
    stock: data.stock,
    priceARS: data.priceARS,
    ...(data.sku === undefined ? {} : { sku: text(data.sku) }),
  };
}

/** Validate Firestore data before exposing it to the catalog or cart. */
export function parseMerchProduct(id: string, value: unknown): MerchProduct {
  const data = record(value);
  if (
    !Array.isArray(data.imageUrls) ||
    !Array.isArray(data.variants) ||
    typeof data.featured !== 'boolean'
  ) {
    throw new Error('INVALID_PRODUCT');
  }
  const status = data.status;
  if (status !== 'draft' && status !== 'published' && status !== 'archived')
    throw new Error('INVALID_PRODUCT');
  const product: MerchProduct = {
    id,
    name: text(data.name),
    slug: text(data.slug),
    description: text(data.description),
    category: text(data.category),
    imageUrls: data.imageUrls.map(text),
    variants: data.variants.map(variant),
    featured: data.featured,
    status,
  };
  if (validateProduct(product)) throw new Error('INVALID_PRODUCT');
  return product;
}
