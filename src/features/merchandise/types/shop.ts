export type MerchProductStatus = 'draft' | 'published' | 'archived';

export interface MerchProductVariant {
  id: string;
  label: string;
  sku?: string;
  priceARS: number;
  stock: number;
  active: boolean;
}

export interface MerchProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  imageUrls: string[];
  status: MerchProductStatus;
  featured: boolean;
  variants: MerchProductVariant[];
}

export interface MerchCartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export type MerchOrderStatus =
  | 'requested'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export interface MerchOrderLine {
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  quantity: number;
  unitPriceARS: number;
  subtotalARS: number;
}

export interface MerchOrder {
  id: string;
  reference: string;
  status: MerchOrderStatus;
  items: MerchOrderLine[];
  totalARS: number;
  createdAt: string;
}

export interface MerchShopSettings {
  whatsappNumber: string;
  acceptingOrders: boolean;
}
