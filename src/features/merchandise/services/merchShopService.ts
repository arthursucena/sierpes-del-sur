import {
  addDoc,
  doc,
  updateDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type { MerchProduct } from '../types/shop';

type NewMerchProduct = Omit<MerchProduct, 'id'>;

export async function getPublishedMerchProducts(): Promise<MerchProduct[]> {
  const productsQuery = query(
    collection(firestore, 'merchProducts'),
    where('status', '==', 'published'),
  );

  const snapshot = await getDocs(productsQuery);

  return snapshot.docs.map((document) => ({
    ...(document.data() as Omit<MerchProduct, 'id'>),
    id: document.id,
  }));
}

export async function getAdminMerchProducts(): Promise<MerchProduct[]> {
  const snapshot = await getDocs(
    collection(firestore, 'merchProducts'),
  );

  return snapshot.docs.map((document) => ({
    ...(document.data() as Omit<MerchProduct, 'id'>),
    id: document.id,
  }));
}

export async function createMerchProduct(
  product: NewMerchProduct,
): Promise<string> {
  const result = await addDoc(collection(firestore, 'merchProducts'), {
    ...product,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return result.id;
}


export async function updateMerchProduct(
  product: MerchProduct,
  changes: {
    name: string;
    description: string;
    category: string;
    imageUrls: string[];
    priceARS: number;
    stock: number;
    status: MerchProduct['status'];
  },
): Promise<void> {
  const variant = product.variants[0];
  const name = changes.name.trim();
  const description = changes.description.trim();
  const category = changes.category.trim();
  const imageUrls = changes.imageUrls.map((url) => url.trim());

  if (!variant) {
    throw new Error('El producto no tiene una variante válida.');
  }

  if (
    !name ||
    name.length > 160 ||
    description.length > 5000 ||
    !category ||
    category.length > 100 ||
    imageUrls.length > 1 ||
    imageUrls.some((url) =>
      url.length > 2000 ||
      !/^https:\/\/[^/\s]+(?:\/[^\s]*)?$/.test(url)
    ) ||
    !Number.isSafeInteger(changes.priceARS) ||
    changes.priceARS < 0 ||
    !Number.isSafeInteger(changes.stock) ||
    changes.stock < 0 ||
    !['draft', 'published', 'archived'].includes(changes.status)
  ) {
    throw new Error('Los datos del producto no son válidos.');
  }

  await updateDoc(doc(firestore, 'merchProducts', product.id), {
    name,
    description,
    category,
    imageUrls,
    variants: [{
      ...variant,
      priceARS: changes.priceARS,
      stock: changes.stock,
    }],
    status: changes.status,
    updatedAt: serverTimestamp(),
  });
}
