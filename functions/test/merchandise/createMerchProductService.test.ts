import {describe, expect, it, vi} from "vitest";
import type {Firestore} from "firebase-admin/firestore";
import {
  createMerchProductService,
  validMerchProduct,
} from "../../src/merchandise/createMerchProductService";

const validProduct = {
  slug: "remera-sierpes",
  name: "Remera Sierpes del Sur",
  description: "Remera oficial del club.",
  category: "Indumentaria",
  imageUrls: ["https://example.com/remera.jpg"],
  status: "published",
  featured: true,
  variants: [{
    id: "talle-m",
    label: "Talle M",
    sku: "REM-M",
    priceARS: 15000,
    stock: 10,
    active: true,
  }],
};

/** Builds an isolated Firestore transaction mock. */
function mockDatabase(role: string | null) {
  const create = vi.fn();
  const get = vi.fn().mockResolvedValue({
    exists: role !== null,
    get: vi.fn().mockReturnValue(role),
  });

  const transaction = {get, create};

  const runTransaction = vi.fn(
    async (callback: (tx: typeof transaction) => Promise<unknown>) =>
      callback(transaction),
  );

  const doc = vi.fn().mockReturnValue({id: "product-123"});
  const collection = vi.fn().mockReturnValue({doc});

  const db = {
    collection,
    runTransaction,
  } as unknown as Firestore;

  return {db, create, get, runTransaction};
}

describe("createMerchProductService", () => {
  it("accepts a valid product", () => {
    expect(validMerchProduct(validProduct)).toBe(true);
  });

  it("rejects negative prices", () => {
    const product = structuredClone(validProduct);
    product.variants[0].priceARS = -1;

    expect(validMerchProduct(product)).toBe(false);
  });

  it("rejects negative stock", () => {
    const product = structuredClone(validProduct);
    product.variants[0].stock = -1;

    expect(validMerchProduct(product)).toBe(false);
  });

  it("rejects duplicate variant identifiers", () => {
    const product = structuredClone(validProduct);
    product.variants.push({...product.variants[0]});

    expect(validMerchProduct(product)).toBe(false);
  });

  it("rejects an unsafe image URL", () => {
    const product = structuredClone(validProduct);
    product.imageUrls = ["javascript:alert(1)"];

    expect(validMerchProduct(product)).toBe(false);
  });

  it("allows an administrator to create a product", async () => {
    const {db, create} = mockDatabase("admin");

    const result = await createMerchProductService(
      db,
      "admin-123",
      validProduct,
    );

    expect(result.productId).toBe("product-123");
    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0][1]).toMatchObject({
      name: validProduct.name,
      status: "published",
    });
  });

  it("blocks a regular user", async () => {
    const {db, create} = mockDatabase("member");

    await expect(
      createMerchProductService(db, "member-123", validProduct),
    ).rejects.toThrow("ADMIN_REQUIRED");

    expect(create).not.toHaveBeenCalled();
  });

  it("blocks an account that does not exist", async () => {
    const {db, create} = mockDatabase(null);

    await expect(
      createMerchProductService(db, "unknown-123", validProduct),
    ).rejects.toThrow("ADMIN_REQUIRED");

    expect(create).not.toHaveBeenCalled();
  });

  it("blocks unauthenticated requests", async () => {
    const {db, create} = mockDatabase("admin");

    await expect(
      createMerchProductService(db, "", validProduct),
    ).rejects.toThrow("UNAUTHENTICATED");

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects invalid data before writing", async () => {
    const {db, create, runTransaction} = mockDatabase("admin");

    await expect(
      createMerchProductService(db, "admin-123", {
        ...validProduct,
        variants: [],
      }),
    ).rejects.toThrow("INVALID_MERCH_PRODUCT");

    expect(create).not.toHaveBeenCalled();
    expect(runTransaction).not.toHaveBeenCalled();
  });
});
