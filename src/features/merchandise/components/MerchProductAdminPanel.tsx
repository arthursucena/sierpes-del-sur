import { useState, type FormEvent } from 'react';

import { createMerchProduct } from '../services/merchShopService';
import { MerchProductList } from './MerchProductList';
import type { MerchProductStatus } from '../types/shop';

function makeSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function MerchProductAdminPanel() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [variantLabel, setVariantLabel] = useState('Único');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [status, setStatus] = useState<MerchProductStatus>('draft');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setError('');
    setSuccess('');

    const priceARS = Number(price);
    const stockValue = Number(stock);

    if (
      !name.trim() ||
      !category.trim() ||
      !variantLabel.trim() ||
      !Number.isSafeInteger(priceARS) ||
      priceARS < 0 ||
      !Number.isSafeInteger(stockValue) ||
      stockValue < 0 ||
      price.trim() === '' ||
      stock.trim() === ''
    ) {
      setError('Revisá los datos obligatorios, el precio y el stock.');
      return;
    }

    const slug = makeSlug(name);

    if (!slug) {
      setError('Ingresá un nombre válido para el producto.');
      return;
    }

    setSaving(true);

    try {
      await createMerchProduct({
        slug,
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
        imageUrls: imageUrl.trim() ? [imageUrl.trim()] : [],
        status,
        featured: false,
        variants: [{
          id: 'unica',
          label: variantLabel.trim(),
          priceARS,
          stock: stockValue,
          active: true,
        }],
      });

      setSuccess('Producto guardado correctamente.');
      setName('');
      setDescription('');
      setCategory('');
      setImageUrl('');
      setVariantLabel('Único');
      setPrice('');
      setStock('');
      setStatus('draft');
    } catch (saveError) {
      console.error('Error creating merchandise product:', saveError);
      setError('No pudimos guardar el producto. Revisá tus permisos y la conexión.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="merch-admin-panel">
      <h2>Gestión de la Tienda</h2>
      <p>Administrá el catálogo de Sierpes del Sur.</p>

      <MerchProductList />

      <h3>Agregar producto</h3>

      <form onSubmit={handleSubmit} className="merch-admin-form">
        <label>
          Nombre del producto
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
          />
        </label>

        <label>
          Descripción
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
          />
        </label>

        <label>
          Categoría
          <input
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            required
            placeholder="Ej.: Indumentaria"
          />
        </label>

        <label>
          URL de la imagen
          <input
            type="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://..."
          />
        </label>

        <label>
          Variante
          <input
            value={variantLabel}
            onChange={(event) => setVariantLabel(event.target.value)}
            required
            placeholder="Ej.: Talle M"
          />
        </label>

        <label>
          Precio (ARS)
          <input
            type="number"
            min="0"
            step="1"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            required
          />
        </label>

        <label>
          Stock
          <input
            type="number"
            min="0"
            step="1"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
            required
          />
        </label>

        <label>
          Estado
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as MerchProductStatus)
            }
          >
            <option value="draft">Borrador</option>
            <option value="published">Publicado</option>
          </select>
        </label>

        {error && <p role="alert" className="form-error">{error}</p>}
        {success && <p role="status">{success}</p>}

        <button type="submit" disabled={saving}>
          {saving ? 'Guardando...' : 'Guardar producto'}
        </button>
      </form>
    </section>
  );
}
