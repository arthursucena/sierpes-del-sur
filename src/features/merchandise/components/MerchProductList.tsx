import { useEffect, useState, type FormEvent } from 'react';

import {
  getAdminMerchProducts,
  updateMerchProduct,
} from '../services/merchShopService';
import type {
  MerchProduct,
  MerchProductStatus,
} from '../types/shop';

const currency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

const statusLabels: Record<MerchProductStatus, string> = {
  draft: 'Borrador',
  published: 'Publicado',
  archived: 'Archivado',
};

export function MerchProductList() {
  const [products, setProducts] = useState<MerchProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [editing, setEditing] = useState<MerchProduct | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [status, setStatus] = useState<MerchProductStatus>('draft');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const result = await getAdminMerchProducts();

        if (active) {
          setProducts(result);
          setError(null);
        }
      } catch (loadError) {
        console.error('Error loading merchandise:', loadError);

        if (active) {
          setError('No pudimos cargar los productos.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      active = false;
    };
  }, [refreshKey]);

  function startEditing(product: MerchProduct) {
    const variant = product.variants[0];

    if (!variant) {
      setError('Este producto no tiene una variante válida.');
      return;
    }

    setEditing(product);
    setName(product.name);
    setDescription(product.description);
    setCategory(product.category);
    setImageUrl(product.imageUrls[0] ?? '');
    setPrice(String(variant.priceARS));
    setStock(String(variant.stock));
    setStatus(product.status);
    setEditError(null);
    setSuccess(null);
  }

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editing || saving) return;

    const priceARS = Number(price);
    const stockValue = Number(stock);
    const cleanName = name.trim();
    const cleanDescription = description.trim();
    const cleanCategory = category.trim();
    const cleanImageUrl = imageUrl.trim();

    if (
      !cleanName ||
      cleanName.length > 160 ||
      cleanDescription.length > 5000 ||
      !cleanCategory ||
      cleanCategory.length > 100 ||
      (cleanImageUrl.length > 0 && (
        cleanImageUrl.length > 2000 ||
        !/^https:\/\/[^/\s]+(?:\/[^\s]*)?$/.test(cleanImageUrl)
      )) ||
      price.trim() === '' ||
      stock.trim() === '' ||
      !Number.isSafeInteger(priceARS) ||
      priceARS < 0 ||
      !Number.isSafeInteger(stockValue) ||
      stockValue < 0
    ) {
      setEditError(
        'Revisá los datos, la imagen HTTPS, el precio y el stock.',
      );
      return;
    }

    setSaving(true);
    setEditError(null);

    try {
      await updateMerchProduct(editing, {
        name: cleanName,
        description: cleanDescription,
        category: cleanCategory,
        imageUrls: cleanImageUrl ? [cleanImageUrl] : [],
        priceARS,
        stock: stockValue,
        status,
      });

      setProducts((previous) => previous.map((product) => {
        if (product.id !== editing.id) return product;

        return {
          ...product,
          name: cleanName,
          description: cleanDescription,
          category: cleanCategory,
          imageUrls: cleanImageUrl ? [cleanImageUrl] : [],
          status,
          variants: product.variants.map((variant, index) =>
            index === 0
              ? { ...variant, priceARS, stock: stockValue }
              : variant
          ),
        };
      }));

      setSuccess('Los cambios se guardaron correctamente.');
      setEditing(null);
    } catch (saveError) {
      console.error('Error updating merchandise:', saveError);
      setEditError(
        'No pudimos guardar los cambios. Revisá tus permisos y volvé a intentar.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="merch-product-list">
      <div className="merch-product-list-header">
        <div>
          <h3>Productos del catálogo</h3>
          <p>Consultá los precios, el stock y la disponibilidad.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefreshKey((value) => value + 1);
          }}
          disabled={loading || saving}
        >
          Actualizar
        </button>
      </div>

      {success && <p role="status">{success}</p>}
      {loading && <p>Cargando productos...</p>}
      {!loading && error && <p role="alert">{error}</p>}

      {!loading && !error && products.length === 0 && (
        <p>Todavía no hay productos registrados.</p>
      )}

      {!loading && !error && products.length > 0 && (
        <div className="merch-product-table-scroll">
          <table className="merch-product-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const variant = product.variants[0];

                return (
                  <tr key={product.id}>
                    <td>
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '5px',
                      }}>
                        <strong>{product.name}</strong>
                        <small>{product.category}</small>
                      </div>
                    </td>
                    <td>
                      {variant
                        ? currency.format(variant.priceARS)
                        : '—'}
                    </td>
                    <td>{variant?.stock ?? '—'}</td>
                    <td>
                      <span className={
                        `merch-status merch-status-${product.status}`
                      }>
                        {statusLabels[product.status]}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => startEditing(product)}
                        disabled={saving || !variant}
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <form
          onSubmit={(event) => void saveChanges(event)}
          className="merch-product-edit-form"
          style={{
            marginTop: '24px',
            padding: '24px',
            border: '1px solid #dededc',
            borderRadius: '16px',
            display: 'grid',
            gap: '16px',
            maxWidth: '560px',
          }}
        >
          <div>
            <h3>Editar producto</h3>
            <p>{editing.name}</p>
          </div>

          <label style={{ display: 'grid', gap: '6px' }}>
            Nombre del producto
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={160}
              required
              disabled={saving}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            Descripción
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={5000}
              rows={4}
              disabled={saving}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            Categoría
            <input
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              maxLength={100}
              required
              disabled={saving}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            URL de la imagen (HTTPS)
            <input
              type="url"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              maxLength={2000}
              placeholder="https://..."
              disabled={saving}
            />
          </label>

          {/^https:\/\/[^/\s]+(?:\/[^\s]*)?$/.test(imageUrl.trim()) && (
            <div className="merch-edit-image-preview">
              <img
                src={imageUrl.trim()}
                alt={`Vista previa de ${name}`}
                style={{
                  display: 'block',
                  width: '100%',
                  maxWidth: '220px',
                  aspectRatio: '1',
                  objectFit: 'cover',
                  borderRadius: '12px',
                }}
              />
              <small>Vista previa de la imagen</small>
            </div>
          )}

          <label style={{ display: 'grid', gap: '6px' }}>
            Precio (ARS)
            <input
              type="number"
              min="0"
              step="1"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              disabled={saving}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            Stock
            <input
              type="number"
              min="0"
              step="1"
              required
              value={stock}
              onChange={(event) => setStock(event.target.value)}
              disabled={saving}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px' }}>
            Estado
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as MerchProductStatus)
              }
              disabled={saving}
            >
              <option value="draft">Borrador</option>
              <option value="published">Publicado</option>
              <option value="archived">Archivado</option>
            </select>
          </label>

          {editError && <p role="alert">{editError}</p>}

          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="submit" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setEditing(null);
                setEditError(null);
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
