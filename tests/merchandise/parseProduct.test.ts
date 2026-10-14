import { expect, it } from 'vitest';
import { parseMerchProduct } from '../../src/features/merchandise/utils/parseProduct';
const valid = {
  name: 'Remera',
  slug: 'remera-sierpes',
  description: '',
  category: 'Indumentaria',
  imageUrls: [],
  featured: false,
  status: 'published',
  variants: [{ id: 'm', label: 'M', active: true, stock: 5, priceARS: 15000 }],
};
it('accepts a valid catalog product', () => {
  expect(parseMerchProduct('remera', valid).variants[0].stock).toBe(5);
});
it('rejects malformed shapes and non-finite or negative inventory', () => {
  for (const value of [
    null,
    { ...valid, variants: {} },
    { ...valid, imageUrls: [123] },
    { ...valid, variants: [{ ...valid.variants[0], stock: -1 }] },
    { ...valid, variants: [{ ...valid.variants[0], priceARS: NaN }] },
  ]) {
    expect(() => parseMerchProduct('remera', value)).toThrow();
  }
});
it('rejects duplicate variants and unexpected publication states', () => {
  expect(() =>
    parseMerchProduct('remera', { ...valid, variants: [valid.variants[0], valid.variants[0]] }),
  ).toThrow();
  expect(() => parseMerchProduct('remera', { ...valid, status: 'unknown' })).toThrow();
});
