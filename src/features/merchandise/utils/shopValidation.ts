import type {
  MerchCartItem,
  MerchProduct,
  MerchProductVariant,
} from '../types/shop';

export function isValidPriceARS(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function isValidStock(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function isValidCartQuantity(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= 99;
}

export function validateVariant(
  variant: MerchProductVariant,
): string | null {
  if (!variant.id.trim()) return 'La variante necesita un identificador.';
  if (!variant.label.trim()) return 'La variante necesita un nombre.';
  if (!isValidPriceARS(variant.priceARS)) return 'Precio inválido.';
  if (!isValidStock(variant.stock)) return 'Stock inválido.';
  return null;
}

export function validateProduct(product: MerchProduct): string | null {
  if (!product.id.trim()) return 'Identificador obligatorio.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug)) {
    return 'Slug inválido.';
  }
  if (!product.name.trim()) return 'Nombre obligatorio.';
  if (!product.category.trim()) return 'Categoría obligatoria.';
  if (!['draft', 'published', 'archived'].includes(product.status)) {
    return 'Estado inválido.';
  }
  if (product.variants.length === 0) {
    return 'Agregá al menos una variante.';
  }

  const ids = new Set<string>();

  for (const variant of product.variants) {
    const error = validateVariant(variant);
    if (error) return error;

    if (ids.has(variant.id)) {
      return 'Las variantes deben tener identificadores únicos.';
    }

    ids.add(variant.id);
  }

  return null;
}

export function validateCartItem(item: MerchCartItem): string | null {
  if (!item.productId.trim() || !item.variantId.trim()) {
    return 'Producto o variante inválidos.';
  }

  if (!isValidCartQuantity(item.quantity)) {
    return 'Cantidad inválida.';
  }

  return null;
}

export function calculateLineSubtotalARS(
  unitPriceARS: number,
  quantity: number,
): number {
  if (!isValidPriceARS(unitPriceARS) || !isValidCartQuantity(quantity)) {
    throw new Error('Precio o cantidad inválidos.');
  }

  const subtotal = unitPriceARS * quantity;

  if (!Number.isSafeInteger(subtotal)) {
    throw new Error('Subtotal fuera de rango.');
  }

  return subtotal;
}
