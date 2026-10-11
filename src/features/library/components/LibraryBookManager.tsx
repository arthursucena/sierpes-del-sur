import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { httpsCallable } from 'firebase/functions';
import { ref, uploadBytesResumable } from 'firebase/storage';
import { firebaseStorage } from '../../../services/firebase/storage';
import { firebaseFunctions } from '../../../services/firebase/functions';
import type { LibraryAccess, LibraryCategory } from '../types/library';

interface Book {
  id: string;
  title: string;
  system: string;
  category: LibraryCategory;
  description: string;
  author: string;
  language: string;
  coverUrl: string | null;
  officialUrl: string | null;
  access: LibraryAccess;
  published: boolean;
  pdf?: {
    path: string;
    size: number;
    contentType: string;
  } | null;
}

type BookData = Omit<Book, 'id' | 'pdf'>;
type Action = 'list' | 'update' | 'publish' | 'delete';

const manage = httpsCallable<
  { action: Action; bookId?: string; book?: BookData; published?: boolean },
  { books?: Book[] }
>(firebaseFunctions, 'manageLibraryBooks');

const attachLibraryPdf = httpsCallable<
  { bookId: string },
  { attached: boolean; size: number }
>(firebaseFunctions, 'attachLibraryPdf');

export function LibraryBookManager() {
  const [books, setBooks] = useState<Book[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [editing, setEditing] = useState<Book | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function loadBooks() {
    const response = await manage({ action: 'list' });
    const updatedBooks = [...(response.data.books ?? [])].sort(
      (a, b) => a.title.localeCompare(b.title, 'es'),
    );

    setBooks(updatedBooks);

    setEditing((current) => {
      if (!current) return null;

      const updated = updatedBooks.find((book) => book.id === current.id);

      if (!updated) return null;

      return {
        ...current,
        pdf: updated.pdf ?? null,
      };
    });
  }

  useEffect(() => {
    let active = true;

    manage({ action: 'list' })
      .then((response) => {
        if (active) {
          setBooks(
            (response.data.books ?? []).sort((a, b) =>
              a.title.localeCompare(b.title, 'es'),
            ),
          );
        }
      })
      .catch((cause: unknown) => {
        console.error('Library list error:', cause);
        if (active) setError('No pudimos cargar los libros.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('es');

    return books.filter((book) => {
      if (filter === 'published' && !book.published) return false;
      if (filter === 'draft' && book.published) return false;

      return [book.title, book.system, book.author]
        .some((value) => value.toLocaleLowerCase('es').includes(term));
    });
  }, [books, query, filter]);

  async function run(
    payload: { action: Action; bookId?: string; book?: BookData; published?: boolean },
    success: string,
  ) {
    if (inFlight.current) return;

    inFlight.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      await manage(payload);
      setEditing(null);
      setMessage(success);

      try {
        await loadBooks();
      } catch (cause) {
        console.error('Library refresh error:', cause);
        setError('El cambio se guardó, pero no pudimos actualizar la lista.');
      }
    } catch (cause) {
      console.error('Library operation error:', cause);
      setError('No pudimos completar la operación. Revisá tus permisos.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function uploadPdf() {
    if (!editing || !pdfFile || inFlight.current) return;

    if (
      !pdfFile.name.toLowerCase().endsWith('.pdf') ||
      pdfFile.size === 0 ||
      pdfFile.size > 200 * 1024 * 1024
    ) {
      setError('Seleccioná un PDF válido de hasta 200 MB.');
      return;
    }

    inFlight.current = true;
    setUploading(true);
    setUploadProgress(0);
    setError(null);
    setUploadMessage(null);

    try {
      const storageRef = ref(
        firebaseStorage,
        `libraryBooks/${editing.id}/source.pdf`,
      );

      const task = uploadBytesResumable(storageRef, pdfFile, {
        contentType: 'application/pdf',
      });

      await new Promise<void>((resolve, reject) => {
        task.on(
          'state_changed',
          (snapshot) => {
            setUploadProgress(
              Math.round(
                (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
              ),
            );
          },
          reject,
          resolve,
        );
      });

      const result = await attachLibraryPdf({ bookId: editing.id });

      setEditing((current) =>
        current && current.id === editing.id
          ? {
              ...current,
              pdf: {
                path: `libraryBooks/${editing.id}/source.pdf`,
                size: result.data.size,
                contentType: 'application/pdf',
              },
            }
          : current,
      );

      setPdfFile(null);
      setUploadMessage('PDF vinculado correctamente al libro.');

      await loadBooks();
    } catch (cause) {
      console.error('Library PDF upload error:', cause);
      const firebaseError = cause as {
        code?: string;
        message?: string;
        serverResponse?: string;
      };
      setError(
        `No pudimos subir el PDF. Código: ${firebaseError.code ?? 'desconocido'}. ` +
        `${firebaseError.message ?? 'Error desconocido.'}`,
      );
    } finally {
      inFlight.current = false;
      setUploading(false);
    }
  }

  function editField<K extends keyof Book>(key: K, value: Book[K]) {
    setEditing((current) => current ? { ...current, [key]: value } : null);
  }

  function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    const book: BookData = {
      title: editing.title,
      system: editing.system,
      category: editing.category,
      description: editing.description,
      author: editing.author,
      language: editing.language,
      coverUrl: editing.coverUrl,
      officialUrl: editing.officialUrl,
      access: editing.access,
      published: editing.published,
    };

    void run(
      { action: 'update', bookId: editing.id, book },
      'Los cambios se guardaron correctamente.',
    );
  }

  return (
    <section className="library-management" aria-labelledby="library-management-heading">
      <div className="library-management-heading">
        <div>
          <h2 id="library-management-heading">Catálogo de libros</h2>
          <p>{books.length} libros registrados</p>
        </div>
        <button
          type="button"
          disabled={busy || loading}
          onClick={() => {
            setError(null);
            void loadBooks().catch(() => setError('No pudimos actualizar la lista.'));
          }}
        >
          Actualizar
        </button>
      </div>

      <div className="library-management-toolbar">
        <label>
          Buscar libros
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Título, sistema o autor..."
          />
        </label>
        <label>
          Estado
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as 'all' | 'published' | 'draft')
            }
          >
            <option value="all">Todos</option>
            <option value="published">Publicados</option>
            <option value="draft">Borradores</option>
          </select>
        </label>
      </div>

      {loading && <p role="status">Cargando catálogo...</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {message && <p role="status" className="library-admin-success">{message}</p>}

      {!loading && filtered.length === 0 && (
        <p className="library-management-empty">
          {books.length === 0
            ? 'Todavía no hay libros registrados.'
            : 'No encontramos libros con esos filtros.'}
        </p>
      )}

      {!loading && filtered.length > 0 && (
        <div className="library-management-table-wrap">
          <table className="library-management-table">
            <thead>
              <tr>
                <th scope="col">Libro</th>
                <th scope="col">Sistema</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((book) => (
                <tr key={book.id}>
                  <td>
                    <strong>{book.title}</strong>
                    <span>{book.author || 'Autor no indicado'}</span>
                  </td>
                  <td>{book.system}</td>
                  <td>
                    <span className={book.published
                      ? 'library-status library-status-published'
                      : 'library-status'}>
                      {book.published ? 'Publicado' : 'Borrador'}
                    </span>
                  </td>
                  <td>
                    <div className="library-management-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditing({ ...book });
                          setPdfFile(null);
                          setUploadMessage(null);
                          setUploadProgress(0);
                          setError(null);
                          setMessage(null);
                        }}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void run(
                          {
                            action: 'publish',
                            bookId: book.id,
                            published: !book.published,
                          },
                          book.published ? 'Libro despublicado.' : 'Libro publicado.',
                        )}
                      >
                        {book.published ? 'Despublicar' : 'Publicar'}
                      </button>
                      <button
                        type="button"
                        className="library-danger-action"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(
                            `¿Eliminar definitivamente "${book.title}"? Esta acción no se puede deshacer.`,
                          )) return;

                          void run(
                            { action: 'delete', bookId: book.id },
                            'Libro eliminado correctamente.',
                          );
                        }}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <form className="library-edit-form" onSubmit={submitEdit}>
          <h3>Editar libro</h3>
          <div className="library-pdf-upload">
            <strong>Archivo PDF</strong>
            <p>Seleccioná el documento del libro. Máximo 200 MB.</p>

            {editing.pdf?.path && (
              <p role="status" className="library-admin-success">
                ✓ PDF vinculado · {(editing.pdf.size / 1048576).toFixed(1)} MB
              </p>
            )}

            <label>
              Seleccionar PDF
              <input
                type="file"
                accept=".pdf,application/pdf"
                disabled={busy || uploading}
                onChange={(event) => {
                  setPdfFile(event.target.files?.[0] ?? null);
                  setUploadMessage(null);
                  setUploadProgress(0);
                }}
              />
            </label>

            {pdfFile && <p>{pdfFile.name}</p>}

            {uploading && (
              <div role="status">
                <progress value={uploadProgress} max={100} />
                <p>Subiendo PDF... {uploadProgress}%</p>
              </div>
            )}

            {uploadMessage && (
              <p role="status" className="library-admin-success">
                {uploadMessage}
              </p>
            )}

            <button
              type="button"
              disabled={!pdfFile || busy || uploading}
              onClick={() => void uploadPdf()}
            >
              {uploading ? 'Subiendo...' : 'Subir PDF'}
            </button>
          </div>


          <div className="library-admin-grid">
            <label>
              Título
              <input
                required
                maxLength={160}
                value={editing.title}
                onChange={(event) => editField('title', event.target.value)}
              />
            </label>
            <label>
              Sistema de rol
              <input
                required
                maxLength={100}
                value={editing.system}
                onChange={(event) => editField('system', event.target.value)}
              />
            </label>
            <label>
              Categoría
              <select
                value={editing.category}
                onChange={(event) =>
                  editField('category', event.target.value as LibraryCategory)
                }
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
                value={editing.author}
                onChange={(event) => editField('author', event.target.value)}
              />
            </label>
            <label>
              Idioma
              <input
                maxLength={40}
                value={editing.language}
                onChange={(event) => editField('language', event.target.value)}
              />
            </label>
            <label>
              Acceso
              <select
                value={editing.access}
                onChange={(event) =>
                  editField('access', event.target.value as LibraryAccess)
                }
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
                value={editing.coverUrl ?? ''}
                onChange={(event) =>
                  editField('coverUrl', event.target.value || null)
                }
              />
            </label>
            <label>
              Enlace oficial (HTTPS)
              <input
                type="url"
                value={editing.officialUrl ?? ''}
                onChange={(event) =>
                  editField('officialUrl', event.target.value || null)
                }
              />
            </label>
          </div>
          <label>
            Descripción
            <textarea
              rows={3}
              maxLength={3000}
              value={editing.description}
              onChange={(event) => editField('description', event.target.value)}
            />
          </label>
          <div className="library-management-actions">
            <button type="submit" disabled={busy}>
              {busy ? 'Guardando...' : 'Guardar cambios'}
            </button>
            <button type="button" disabled={busy} onClick={() => setEditing(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
