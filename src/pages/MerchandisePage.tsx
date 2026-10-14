import { parseMerchProduct } from '../features/merchandise/utils/parseProduct';
import {
  buildWhatsAppOrderUrl,
  isValidWhatsAppNumber,
} from '../features/merchandise/utils/whatsappOrder';
import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';

import { firestore } from '../services/firebase/firestore';
import type { MerchCartItem, MerchProduct } from '../features/merchandise/types/shop';
import { getProductImage } from '../features/merchandise/utils/productImage';

import '../styles/tienda.css';

const shopPhone = import.meta.env.VITE_TIENDA_WHATSAPP?.trim() ?? '';
const whatsappAvailable = isValidWhatsAppNumber(shopPhone);

const currency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

function ProductCard({
  product,
  onAdd,
  cart,
}: {
  product: MerchProduct;
  onAdd: (productId: string, variantId: string) => string | null;
  cart: MerchCartItem[];
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const imageUrl = getProductImage(product);
  const available = product.variants.filter((variant) => variant.active && variant.stock > 0);

  const [selectedId, setSelectedId] = useState(available[0]?.id ?? '');

  const selected = available.find((variant) => variant.id === selectedId) ?? available[0];

  const quantityInCart =
    cart.find((item) => item.productId === product.id && item.variantId === selected?.id)
      ?.quantity ?? 0;

  const lowestPrice = Math.min(
    ...product.variants.filter((variant) => variant.active).map((variant) => variant.priceARS),
  );

  return (
    <article className="tienda-card">
      <div
        className={`tienda-card-image${imageUrl === '/images/tienda/remera-sierpes.jpg' ? ' tienda-card-image--portrait' : ''}`}
      >
        {imageUrl ? (
          <img src={imageUrl} alt={product.name} loading="lazy" />
        ) : (
          <div className="tienda-image-placeholder">SIERPES DEL SUR</div>
        )}

        {product.featured && <span className="tienda-featured">DESTACADO</span>}
      </div>

      <div className="tienda-card-content">
        <p className="tienda-category">{product.category}</p>
        <h2>{product.name}</h2>

        {product.description && <p className="tienda-description">{product.description}</p>}

        <div className="tienda-card-bottom">
          <p className="tienda-price">
            {Number.isFinite(lowestPrice)
              ? currency.format(selected?.priceARS ?? lowestPrice)
              : 'Consultar precio'}
          </p>

          {available.length > 0 ? (
            <>
              <label className="tienda-variant-label">
                Talle
                <select
                  value={selected?.id ?? ''}
                  onChange={(event) => setSelectedId(event.target.value)}
                >
                  {available.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.label}
                    </option>
                  ))}
                </select>
              </label>

              <p className="tienda-stock">Disponible · {selected?.stock ?? 0} unidades</p>
              <button
                className="tienda-add-button"
                type="button"
                onClick={() => {
                  if (!selected) return;
                  const result = onAdd(product.id, selected.id);
                  setFeedback(result ?? '¡Agregado al carrito!');
                }}
              >
                Agregar al carrito
              </button>
              {(quantityInCart > 0 || feedback) && (
                <p className="tienda-cart-feedback" role="status">
                  {quantityInCart > 0
                    ? `En tu carrito · ${quantityInCart} ${quantityInCart === 1 ? 'unidad' : 'unidades'}`
                    : feedback === '¡Agregado al carrito!'
                      ? null
                      : feedback}
                </p>
              )}
            </>
          ) : (
            <p className="tienda-sold-out">Sin stock por el momento</p>
          )}
        </div>
      </div>
    </article>
  );
}

export function MerchandisePage() {
  const [products, setProducts] = useState<MerchProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState('Todos');
  const [cart, setCart] = useState<MerchCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const cartDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!cartOpen) return;
    const dialog = cartDialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, [cartOpen]);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const snapshot = await getDocs(
          query(collection(firestore, 'merchProducts'), where('status', '==', 'published')),
        );

        if (!active) return;

        const results = snapshot.docs.map((doc) => parseMerchProduct(doc.id, doc.data()));

        setProducts(
          results.sort(
            (a, b) =>
              Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name, 'es-AR'),
          ),
        );
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProducts();

    return () => {
      active = false;
    };
  }, []);

  const cartLines = useMemo(
    () =>
      cart.flatMap((item) => {
        const product = products.find((p) => p.id === item.productId);
        const variant = product?.variants.find((v) => v.id === item.variantId && v.active);

        if (!product || !variant) return [];

        return [
          {
            ...item,
            product,
            variant,
            subtotal: item.quantity * variant.priceARS,
          },
        ];
      }),
    [cart, products],
  );

  const cartCount = cartLines.reduce((total, line) => total + line.quantity, 0);

  const cartTotal = cartLines.reduce((total, line) => total + line.subtotal, 0);

  function addToCart(productId: string, variantId: string): string | null {
    const variant = products
      .find((p) => p.id === productId)
      ?.variants.find((v) => v.id === variantId && v.active);

    if (!variant || variant.stock <= 0) {
      return 'Este producto no tiene stock disponible.';
    }

    const current = cart.find(
      (item) => item.productId === productId && item.variantId === variantId,
    );

    if ((current?.quantity ?? 0) >= Math.min(variant.stock, 99)) {
      return 'Ya agregaste la cantidad máxima disponible.';
    }

    setCart((previous) => {
      const existing = previous.find(
        (item) => item.productId === productId && item.variantId === variantId,
      );

      if (existing) {
        return previous.map((item) =>
          item === existing
            ? { ...item, quantity: Math.min(item.quantity + 1, variant.stock, 99) }
            : item,
        );
      }

      return [...previous, { productId, variantId, quantity: 1 }];
    });

    return null;
  }

  function changeQuantity(productId: string, variantId: string, change: number) {
    setCart((previous) =>
      previous.flatMap((item) => {
        if (item.productId !== productId || item.variantId !== variantId) {
          return [item];
        }

        const variant = products
          .find((p) => p.id === productId)
          ?.variants.find((v) => v.id === variantId && v.active);

        if (!variant) return [];

        const next = Math.max(0, Math.min(item.quantity + change, variant.stock, 99));

        return next === 0 ? [] : [{ ...item, quantity: next }];
      }),
    );
  }

  function finishOrderByWhatsApp() {
    if (cartLines.length === 0) return;

    try {
      const url = buildWhatsAppOrderUrl(
        shopPhone,
        cartLines.map((line) => ({
          productName: line.product.name,
          variantLabel: line.variant.label,
          quantity: line.quantity,
          subtotal: line.subtotal,
        })),
        cartTotal,
      );
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      window.alert(
        'No pudimos preparar el pedido. Revisá el carrito y la configuración del WhatsApp de la tienda.',
      );
    }
  }

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(products.map((p) => p.category))).sort()],
    [products],
  );

  const visibleProducts = useMemo(
    () =>
      category === 'Todos' ? products : products.filter((product) => product.category === category),
    [products, category],
  );

  return (
    <main className="tienda-page">
      <header className="tienda-hero">
        <p className="tienda-kicker">SIERPES DEL SUR / ROSARIO</p>
        <h1>
          Tienda <em>del club.</em>
        </h1>
        <p className="tienda-hero-description">
          Consultá los productos disponibles y armá tu pedido.
        </p>
      </header>

      <section className="tienda-content" aria-labelledby="tienda-title">
        <div className="tienda-section-header">
          <div>
            <p className="tienda-eyebrow">NUESTRA COLECCIÓN</p>
            <h2 id="tienda-title">La Tienda</h2>
          </div>
          <div className="tienda-header-actions">
            {!loading && !error && (
              <span className="tienda-count">
                {visibleProducts.length} {visibleProducts.length === 1 ? 'producto' : 'productos'}
              </span>
            )}
            <button
              className="tienda-cart-trigger"
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Abrir carrito, ${cartCount} ${cartCount === 1 ? 'producto' : 'productos'}`}
            >
              Carrito <span>{cartCount}</span>
            </button>
          </div>
        </div>

        {loading && (
          <p className="tienda-message" role="status">
            Cargando productos...
          </p>
        )}

        {!loading && error && (
          <p className="tienda-message" role="alert">
            No pudimos cargar los productos. Intentá nuevamente más tarde.
          </p>
        )}

        {!loading && !error && products.length === 0 && (
          <div className="tienda-empty">
            <p className="tienda-eyebrow">PRÓXIMAMENTE</p>
            <h3>Algo especial está por llegar.</h3>
            <p>Estamos preparando nuestra colección. Volvé pronto para descubrirla.</p>
          </div>
        )}

        {!loading && !error && products.length > 0 && (
          <>
            {categories.length > 2 && (
              <div className="tienda-filters" aria-label="Categorías">
                {categories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={item === category ? 'active' : ''}
                    aria-pressed={item === category}
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}

            <div className="tienda-grid">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={addToCart} cart={cart} />
              ))}
            </div>
          </>
        )}
      </section>

      {cartOpen && (
        <dialog
          ref={cartDialogRef}
          className="tienda-cart-overlay"
          aria-labelledby="tienda-cart-title"
          onCancel={(event) => {
            event.preventDefault();
            setCartOpen(false);
          }}
        >
          <button
            type="button"
            className="tienda-cart-backdrop"
            aria-label="Cerrar carrito"
            onClick={() => setCartOpen(false)}
          />
          <aside className="tienda-cart-drawer" aria-labelledby="tienda-cart-title">
            <div className="tienda-cart-top">
              <div>
                <p className="tienda-eyebrow">TU SELECCIÓN</p>
                <h2 id="tienda-cart-title">Tu carrito</h2>
              </div>
              <button
                type="button"
                className="tienda-cart-close"
                onClick={() => setCartOpen(false)}
                aria-label="Cerrar carrito"
              >
                ×
              </button>
            </div>

            {cartLines.length === 0 ? (
              <div className="tienda-cart-empty">
                <p>Tu carrito está vacío.</p>
                <button type="button" onClick={() => setCartOpen(false)}>
                  Seguir comprando
                </button>
              </div>
            ) : (
              <>
                <div className="tienda-cart-items">
                  {cartLines.map((line) => (
                    <article
                      className="tienda-cart-line"
                      key={`${line.productId}:${line.variantId}`}
                    >
                      <div>
                        <strong>{line.product.name}</strong>
                        <p>{line.variant.label}</p>
                        <span>{currency.format(line.subtotal)}</span>
                      </div>
                      <div className="tienda-cart-quantity">
                        <button
                          type="button"
                          aria-label={`Quitar una unidad de ${line.product.name}`}
                          onClick={() => changeQuantity(line.productId, line.variantId, -1)}
                        >
                          −
                        </button>
                        <span>{line.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Agregar una unidad de ${line.product.name}`}
                          disabled={line.quantity >= Math.min(line.variant.stock, 99)}
                          onClick={() => changeQuantity(line.productId, line.variantId, 1)}
                        >
                          +
                        </button>
                      </div>
                      <button
                        className="tienda-cart-remove"
                        type="button"
                        onClick={() =>
                          setCart((previous) =>
                            previous.filter(
                              (item) =>
                                item.productId !== line.productId ||
                                item.variantId !== line.variantId,
                            ),
                          )
                        }
                      >
                        Quitar
                      </button>
                    </article>
                  ))}
                </div>

                <div className="tienda-cart-footer">
                  <div className="tienda-cart-total">
                    <strong>Total</strong>
                    <strong>{currency.format(cartTotal)}</strong>
                  </div>
                  <p>Los productos todavía no están reservados.</p>
                  <button
                    type="button"
                    className="tienda-cart-continue"
                    onClick={() => setCartOpen(false)}
                  >
                    Seguir comprando
                  </button>
                  <button
                    type="button"
                    className="tienda-cart-checkout"
                    disabled={!whatsappAvailable}
                    onClick={finishOrderByWhatsApp}
                  >
                    Finalizar compra por WhatsApp
                  </button>
                  {!whatsappAvailable && (
                    <p>Las consultas por WhatsApp todavía no están disponibles.</p>
                  )}
                </div>
              </>
            )}
          </aside>
        </dialog>
      )}
    </main>
  );
}
