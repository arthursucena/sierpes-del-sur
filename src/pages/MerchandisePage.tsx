import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';

import { firestore } from '../services/firebase/firestore';
import type { MerchCartItem, MerchProduct } from '../features/merchandise/types/shop';

import '../styles/tienda.css';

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
  const available = product.variants.filter(
    (variant) => variant.active && variant.stock > 0,
  );

  const [selectedId, setSelectedId] = useState(
    available[0]?.id ?? '',
  );

  const selected = available.find(
    (variant) => variant.id === selectedId,
  ) ?? available[0];

  const quantityInCart = cart.find(
    (item) => item.productId === product.id && item.variantId === selected?.id,
  )?.quantity ?? 0;

  const lowestPrice = Math.min(
    ...product.variants
      .filter((variant) => variant.active)
      .map((variant) => variant.priceARS),
  );

  return (
    <article className="tienda-card">
      <div className="tienda-card-image">
        {product.imageUrls[0] ? (
          <img
            src={product.imageUrls[0]}
            alt={product.name}
            loading="lazy"
          />
        ) : (
          <div className="tienda-image-placeholder">
            SIERPES DEL SUR
          </div>
        )}

        {product.featured && (
          <span className="tienda-featured">DESTACADO</span>
        )}
      </div>

      <div className="tienda-card-content">
        <p className="tienda-category">{product.category}</p>
        <h2>{product.name}</h2>

        {product.description && (
          <p className="tienda-description">
            {product.description}
          </p>
        )}

        <div className="tienda-card-bottom">
          <p className="tienda-price">
            {Number.isFinite(lowestPrice)
              ? currency.format(selected?.priceARS ?? lowestPrice)
              : 'Consultar precio'}
          </p>

          {available.length > 0 ? (
            <>
              <label className="tienda-variant-label">
                Presentación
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

              <p className="tienda-stock">
                Disponible · {selected?.stock ?? 0} unidades
              </p>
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
                    : feedback === '¡Agregado al carrito!' ? null : feedback}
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

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const snapshot = await getDocs(
          query(
            collection(firestore, 'merchProducts'),
            where('status', '==', 'published'),
          ),
        );

        if (!active) return;

        const results = snapshot.docs.map((doc) => ({
          ...doc.data(),
          id: doc.id,
        })) as MerchProduct[];

        setProducts(results.sort((a, b) =>
          Number(b.featured) - Number(a.featured) ||
          a.name.localeCompare(b.name, 'es-AR'),
        ));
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

  const cartLines = useMemo(() => cart.flatMap((item) => {
    const product = products.find((p) => p.id === item.productId);
    const variant = product?.variants.find(
      (v) => v.id === item.variantId && v.active,
    );

    if (!product || !variant) return [];

    return [{
      ...item,
      product,
      variant,
      subtotal: item.quantity * variant.priceARS,
    }];
  }), [cart, products]);

  const cartCount = cartLines.reduce(
    (total, line) => total + line.quantity, 0,
  );

  const cartTotal = cartLines.reduce(
    (total, line) => total + line.subtotal, 0,
  );

  function addToCart(productId: string, variantId: string): string | null {
    const variant = products.find((p) => p.id === productId)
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
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previous, { productId, variantId, quantity: 1 }];
    });

    return null;
  }

  function changeQuantity(
    productId: string,
    variantId: string,
    change: number,
  ) {
    setCart((previous) => previous.flatMap((item) => {
      if (item.productId !== productId || item.variantId !== variantId) {
        return [item];
      }

      const variant = products.find((p) => p.id === productId)
        ?.variants.find((v) => v.id === variantId && v.active);

      if (!variant) return [];

      const next = Math.max(
        0,
        Math.min(item.quantity + change, variant.stock, 99),
      );

      return next === 0 ? [] : [{ ...item, quantity: next }];
    }));
  }

  function finishOrderByWhatsApp() {
    if (cartLines.length === 0) return;

    const phone = import.meta.env.VITE_TIENDA_WHATSAPP?.trim();

    if (!phone || !/^\\d{10,15}$/.test(phone)) {
      window.alert(
        'Todavía no está configurado el WhatsApp de la tienda.',
      );
      return;
    }

    const details = cartLines.map((line) =>
      `• ${line.product.name} (${line.variant.label})\\n` +
      `  Cantidad: ${line.quantity}\\n` +
      `  Subtotal: ${currency.format(line.subtotal)}`,
    ).join('\\n\\n');

    const message = [
      '¡Hola! ¿Cómo andan?',
      '',
      'Quisiera consultar para comprar estos productos de Sierpes del Sur:',
      '',
      details,
      '',
      `*Total: ${currency.format(cartTotal)}*`,
      '',
      '¿Me cuentan cómo coordinamos el pago y la entrega?',
      '',
      '¡Muchas gracias!',
    ].join('\\n');

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  const categories = useMemo(
    () => [
      'Todos',
      ...Array.from(new Set(products.map((p) => p.category))).sort(),
    ],
    [products],
  );

  const visibleProducts = useMemo(
    () => category === 'Todos'
      ? products
      : products.filter((product) => product.category === category),
    [products, category],
  );

  return (
    <main className="tienda-page">
      <header className="tienda-hero">
        <p className="tienda-kicker">SIERPES DEL SUR / ROSARIO</p>
        <h1>Historias que podés <em>llevar con vos.</em></h1>
        <p className="tienda-hero-description">
          Objetos para llevar tus aventuras más allá de la mesa.
          Descubrí la tienda de nuestra comunidad.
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
                {visibleProducts.length} productos
              </span>
            )}
            <button
              className="tienda-cart-trigger"
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Abrir carrito, ${cartCount} productos`}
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
            <p>
              Estamos preparando nuestra colección.
              Volvé pronto para descubrirla.
            </p>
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
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={addToCart}
                  cart={cart}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {cartOpen && (
        <div className="tienda-cart-overlay">
          <button
            type="button"
            className="tienda-cart-backdrop"
            aria-label="Cerrar carrito"
            onClick={() => setCartOpen(false)}
          />
          <aside
            className="tienda-cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tienda-cart-title"
          >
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
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                >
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
                          onClick={() => changeQuantity(
                            line.productId, line.variantId, -1,
                          )}
                        >−</button>
                        <span>{line.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Agregar una unidad de ${line.product.name}`}
                          disabled={line.quantity >= Math.min(line.variant.stock, 99)}
                          onClick={() => changeQuantity(
                            line.productId, line.variantId, 1,
                          )}
                        >+</button>
                      </div>
                      <button
                        className="tienda-cart-remove"
                        type="button"
                        onClick={() => setCart((previous) => previous.filter(
                          (item) => item.productId !== line.productId ||
                            item.variantId !== line.variantId,
                        ))}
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
                    onClick={finishOrderByWhatsApp}
                  >
                    Finalizar compra por WhatsApp
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
