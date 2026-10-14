import type { MerchProduct } from '../types/shop';

/** Official catalog photography shipped with the site, without Storage uploads. */
const catalogImages: Record<string, string> = {
  'remera-sierpes': '/images/tienda/remera-sierpes.jpg',
};

export function getProductImage(product: MerchProduct): string | undefined {
  const nameKey = product.name.trim().toLocaleLowerCase('es-AR').replace(/\s+/g, '-');
  return catalogImages[product.slug] ?? catalogImages[nameKey] ?? product.imageUrls[0];
}
