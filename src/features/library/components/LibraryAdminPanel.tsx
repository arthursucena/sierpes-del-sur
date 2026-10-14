import { Link } from 'react-router-dom';
import { getDriveCatalog } from '../services/driveCatalogService';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LibraryBookManager } from './LibraryBookManager';
import { httpsCallable } from '../../../services/firebase/callable';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type { LibraryAccess, LibraryCategory } from '../types/library';

interface BookForm {
  title: string;
  system: string;
  category: LibraryCategory;
  description: string;
  author: string;
  language: string;
  coverUrl: string;
  officialUrl: string;
  access: LibraryAccess;
}

const initialForm: BookForm = {
  title: '',
  system: '',
  category: 'reglamento',
  description: '',
  author: '',
  language: 'es',
  coverUrl: '',
  officialUrl: '',
  access: 'catalog',
};

const createLibraryBook = httpsCallable<
  { book: Record<string, unknown> },
  { bookId: string; published: boolean }
>(firebaseFunctions, 'createLibraryBook');

export function LibraryAdminPanel() {
  const [importedCount, setImportedCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    void getDriveCatalog()
      .then((books) => {
        if (active) setImportedCount(books.length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<BookForm>(initialForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  function update<K extends keyof BookForm>(key: K, value: BookForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage(null);
    setError(null);
  }

  async function save(published: boolean) {
    if (submitting.current) return;

    submitting.current = true;
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      await createLibraryBook({
        book: {
          ...form,
          title: form.title.trim(),
          system: form.system.trim(),
          description: form.description.trim(),
          author: form.author.trim(),
          language: form.language.trim(),
          coverUrl: form.coverUrl.trim() || null,
          officialUrl: form.officialUrl.trim() || null,
          published,
        },
      });

      setForm(initialForm);
      setMessage(
        published
          ? 'El libro se publicó correctamente en la biblioteca.'
          : 'El libro se guardó como borrador.',
      );
    } catch (saveError) {
      console.error('Error saving library book:', saveError);
      setError('No pudimos guardar el libro. Revisá los datos y tus permisos.');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const published = submitter instanceof HTMLButtonElement && submitter.value === 'publish';

    void save(published);
  }

  return (
    <section className="library-admin" aria-labelledby="library-admin-heading">
      <h2 id="library-admin-heading">Biblioteca</h2>
      <p>Agregá reglamentos, aventuras y material de consulta al catálogo.</p>

      {importedCount !== null && (
        <aside className="library-import-status">
          <strong>{importedCount.toLocaleString('es-AR')} materiales vinculados desde Drive</strong>
          <p>
            Los documentos permanecen en su carpeta original. Este catálogo se consulta desde la
            biblioteca y no se incluye en la gestión de libros cargados al club.
          </p>
          <Link to="/biblioteca">Consultar biblioteca</Link>
        </aside>
      )}
      <LibraryBookManager />

      <div className="library-create-panel">
        <button
          type="button"
          className="library-create-toggle"
          aria-expanded={showCreate}
          onClick={() => setShowCreate((value) => !value)}
        >
          {showCreate ? 'Cerrar formulario' : '+ Agregar libro'}
        </button>

        {showCreate && (
          <form onSubmit={handleSubmit}>
            <div className="library-admin-grid">
              <label>
                Título
                <input
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(event) => update('title', event.target.value)}
                  placeholder="Ej. Manual del jugador"
                />
              </label>

              <label>
                Sistema de rol
                <input
                  required
                  maxLength={100}
                  value={form.system}
                  onChange={(event) => update('system', event.target.value)}
                  placeholder="Ej. Dungeons & Dragons"
                />
              </label>

              <label>
                Categoría
                <select
                  value={form.category}
                  onChange={(event) => update('category', event.target.value as LibraryCategory)}
                >
                  <option value="reglamento">Reglamento</option>
                  <option value="aventura">Aventura</option>
                  <option value="escenario">Escenario</option>
                  <option value="suplemento">Suplemento</option>
                  <option value="otro">Otro</option>
                </select>
              </label>

              <label>
                Autor o editorial
                <input
                  maxLength={160}
                  value={form.author}
                  onChange={(event) => update('author', event.target.value)}
                />
              </label>

              <label>
                Idioma
                <input
                  maxLength={40}
                  value={form.language}
                  onChange={(event) => update('language', event.target.value)}
                />
              </label>

              <label>
                Acceso
                <select
                  value={form.access}
                  onChange={(event) => update('access', event.target.value as LibraryAccess)}
                >
                  <option value="catalog">Solo catálogo</option>
                  <option value="public">Material público</option>
                  <option value="members">Reservado para socios</option>
                </select>
              </label>

              <label>
                URL de la portada (HTTPS)
                <input
                  type="url"
                  value={form.coverUrl}
                  onChange={(event) => update('coverUrl', event.target.value)}
                  placeholder="https://..."
                />
              </label>

              <label>
                Enlace oficial (HTTPS)
                <input
                  type="url"
                  value={form.officialUrl}
                  onChange={(event) => update('officialUrl', event.target.value)}
                  placeholder="https://..."
                />
              </label>
            </div>

            <label>
              Descripción
              <textarea
                maxLength={3000}
                rows={4}
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                placeholder="Contá de qué trata este material..."
              />
            </label>

            <div className="library-admin-actions">
              <button type="submit" name="publication" value="draft" disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar borrador'}
              </button>
              <button type="submit" name="publication" value="publish" disabled={saving}>
                {saving ? 'Publicando...' : 'Publicar en biblioteca'}
              </button>
            </div>

            {message && (
              <p role="status" className="library-admin-success">
                {message}
              </p>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
