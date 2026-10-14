import { normalizeSearchText } from '../utils/searchText';
import { getDriveCatalog } from '../features/library/services/driveCatalogService';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { subscribeToPublicLibraryBooks } from '../features/library/services/libraryService';
import type { LibraryBook } from '../features/library/types/library';
const LibraryPdfReader = lazy(async () => {
  const module = await import('../features/library/components/LibraryPdfReader');
  return { default: module.LibraryPdfReader };
});
import '../styles/library.css';

const PAGE_SIZE = 24;

const categoryLabels = {
  reglamento: 'Reglamento',
  aventura: 'Aventura',
  escenario: 'Escenario',
  suplemento: 'Suplemento',
  otro: 'Otro',
};

export function LibraryPage() {
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [system, setSystem] = useState('todos');
  const [readingBook, setReadingBook] = useState<LibraryBook | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    let active = true;
    let localBooks: LibraryBook[] = [];
    let importedBooks: LibraryBook[] = [];
    let localReady = false;
    let importedReady = false;
    const update = () => {
      if (!active) return;
      setBooks(
        [
          ...new Map([...importedBooks, ...localBooks].map((book) => [book.id, book])).values(),
        ].sort((a, b) => a.title.localeCompare(b.title, 'es')),
      );
      if (localReady && importedReady) setLoading(false);
    };
    const unsubscribe = subscribeToPublicLibraryBooks(
      (records) => {
        localBooks = records;
        localReady = true;
        update();
      },
      () => {
        if (active) {
          localReady = true;
          setError(true);
          update();
        }
      },
    );
    void getDriveCatalog()
      .then((records) => {
        importedBooks = records;
        importedReady = true;
        update();
      })
      .catch(() => {
        if (active) {
          importedReady = true;
          setError(true);
          update();
        }
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const systems = useMemo(
    () => [...new Set(books.map((book) => book.system).filter(Boolean))].sort(),
    [books],
  );

  const filteredBooks = useMemo(() => {
    const term = normalizeSearchText(search);

    return books.filter((book) => {
      const matchesSystem = system === 'todos' || book.system === system;
      const searchable = normalizeSearchText(
        [book.title, book.system, book.author, book.description].join(' '),
      );

      return matchesSystem && searchable.includes(term);
    });
  }, [books, search, system]);

  return (
    <main className="page-shell library-page">
      <header className="library-hero">
        <p className="eyebrow">SIERPES DEL SUR / ARCHIVO DE MUNDOS</p>
        <h1>Biblioteca</h1>
        <p>Reglamentos y aventuras para tus partidas. Buscá por título, autor o sistema.</p>
      </header>

      <section className="library-content" aria-label="Catálogo de biblioteca">
        <div className="library-toolbar">
          <label>
            <span>Buscar materiales</span>
            <input
              type="search"
              placeholder="Título, autor o universo..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            />
          </label>

          <label>
            <span>Sistema de rol</span>
            <select
              value={system}
              onChange={(event) => {
                setSystem(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              <option value="todos">Todos los sistemas</option>
              {systems.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!loading && (
          <p className="library-result-count" aria-live="polite">
            {filteredBooks.length.toLocaleString('es-AR')} materiales
          </p>
        )}
        {loading && <p role="status">Explorando el archivo...</p>}

        {!loading && error && (
          <p className="form-error" role="alert">
            No pudimos cargar una parte de la biblioteca. Intentá nuevamente más tarde.
          </p>
        )}

        {!loading && !error && books.length === 0 && (
          <div className="library-empty">
            <h2>Una biblioteca por descubrir</h2>
            <p>Próximamente vas a encontrar los materiales del club en este espacio.</p>
          </div>
        )}

        {!loading && books.length > 0 && filteredBooks.length === 0 && (
          <p>No encontramos materiales con esos filtros.</p>
        )}

        {!loading && filteredBooks.length > 0 && (
          <div className="library-grid">
            {filteredBooks.slice(0, visibleCount).map((book) => (
              <article className="library-book" key={book.id}>
                {book.coverUrl && (
                  <div className="library-book__cover">
                    <img src={book.coverUrl} alt={book.title} loading="lazy" />
                  </div>
                )}
                <div className="library-book__body">
                  <p className="library-book__system">{book.system || 'Rol'}</p>
                  <h2>{book.title}</h2>
                  {book.source?.collectionPath && (
                    <p className="library-book__collection">{book.source.collectionPath}</p>
                  )}
                  <p className="library-book__category">
                    {categoryLabels[book.category]}
                    {book.access === 'members' ? ' · Para socios' : ''}
                  </p>
                  {book.description && <p>{book.description}</p>}
                  {book.hasPdf && book.access !== 'catalog' && (
                    <button
                      type="button"
                      className="library-read-button"
                      onClick={() => setReadingBook(book)}
                    >
                      {book.access === 'members' ? 'Leer libro · Socios' : 'Leer libro'}
                    </button>
                  )}
                  {book.officialUrl && (
                    <a href={book.officialUrl} target="_blank" rel="noopener noreferrer">
                      Ver referencia oficial ↗
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        {!loading && filteredBooks.length > visibleCount && (
          <div className="library-load-more">
            <button
              type="button"
              className="library-read-button"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            >
              Cargar más libros
            </button>
          </div>
        )}
      </section>
      {readingBook && (
        <Suspense fallback={<p role="status">Preparando lector...</p>}>
          <LibraryPdfReader book={readingBook} onClose={() => setReadingBook(null)} />
        </Suspense>
      )}
    </main>
  );
}
