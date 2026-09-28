export type MerchandiseStatus = 'available' | 'reserved' | 'unavailable';

export interface MerchandiseItem {
  id: string;
  name: string;
  description?: string;
  eventEdition?: string;
  imageUrl?: string;
  price?: number;
  currency?: 'ARS';
  quantityAvailable: number;
  status: MerchandiseStatus;
}
