import { describe, expect, it } from 'vitest';

import {
  calculateLineSubtotalARS,
  isValidCartQuantity,
  isValidPriceARS,
  isValidStock,
  validateCartItem,
  validateProduct,
} from './shopValidation';

import type { MerchProduct } from '../types/shop';

const product: MerchProduct = {
  id: 'product-1',
  slug: 'remera-sierpes',
  name: 'Remera Sierpes',
  description: 'Remera oficial',
  category: 'Indumentaria',
  imageUrls: [],
  status: 'published',
  featured: false,
  variants: [
    {
      id: 'black-m',
      label: 'Negro / M',
      priceARS: 18000,
      stock: 5,
      active: true,
    },
  ],
};

describe('merchandise validation', () => {
  it('acepta un producto válido', () => {
    expect(validateProduct(product)).toBeNull();
  });

  it('rechaza precios negativos o decimales', () => {
    expect(isValidPriceARS(-1)).toBe(false);
    expect(isValidPriceARS(10.5)).toBe(false);
  });

  it('rechaza stock negativo o decimal', () => {
    expect(isValidStock(-1)).toBe(false);
    expect(isValidStock(2.5)).toBe(false);
  });

  it('rechaza cantidades inválidas', () => {
    expect(isValidCartQuantity(0)).toBe(false);
    expect(isValidCartQuantity(100)).toBe(false);
    expect(isValidCartQuantity(1.5)).toBe(false);
  });

  it('rechaza variantes duplicadas', () => {
    const duplicate = {
      ...product,
      variants: [product.variants[0], product.variants[0]],
    };

    expect(validateProduct(duplicate)).toContain('únicos');
  });

  it('rechaza una variante con precio inválido', () => {
    const invalid = {
      ...product,
      variants: [{ ...product.variants[0], priceARS: -100 }],
    };

    expect(validateProduct(invalid)).toBe('Precio inválido.');
  });

  it('valida los artículos del carrito', () => {
    expect(
      validateCartItem({
        productId: 'product-1',
        variantId: 'black-m',
        quantity: 2,
      }),
    ).toBeNull();

    expect(
      validateCartItem({
        productId: 'product-1',
        variantId: 'black-m',
        quantity: 0,
      }),
    ).not.toBeNull();
  });

  it('calcula subtotales en ARS', () => {
    expect(calculateLineSubtotalARS(18000, 2)).toBe(36000);
  });

  it('rechaza subtotales fuera de rango', () => {
    expect(() =>
      calculateLineSubtotalARS(Number.MAX_SAFE_INTEGER, 2),
    ).toThrow();
  });
});
