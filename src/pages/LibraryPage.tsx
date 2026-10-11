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
    const unsubscribe = subscribeToPublicLibraryBooks(
      (records) => {
        setBooks(records);
        setError(false);
        setLoading(false);
      },
      (loadError) => {
        console.error('Error loading library:', loadError);
        setError(true);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, []);

  const systems = useMemo(
    () => [...new Set(books.map((book) => book.system).filter(Boolean))].sort(),
    [books],
  );

  const filteredBooks = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es');

    return books.filter((book) => {
      const matchesSystem = system === 'todos' || book.system === system;
      const searchable = [book.title, book.system, book.author, book.description]
        .join(' ')
        .toLocaleLowerCase('es');

      return matchesSystem && searchable.includes(term);
    });
  }, [books, search, system]);

  return (
    <main className="page-shell library-page">
      <header className="library-hero">
        <p className="eyebrow">SIERPES DEL SUR / ARCHIVO DE MUNDOS</p>
        <h1>Biblioteca</h1>
        <p>
          Cada libro abre una puerta. Explorá reglamentos, aventuras
          y universos para tus próximas partidas.
        </p>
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
            <select value={system} onChange={(event) => {
                setSystem(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}>
              <option value="todos">Todos los sistemas</option>
              {systems.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        {loading && <p role="status">Explorando el archivo...</p>}

        {!loading && error && (
          <p className="form-error" role="alert">
            No pudimos cargar la biblioteca. Intentá nuevamente más tarde.
          </p>
        )}

        {!loading && !error && books.length === 0 && (
          <div className="library-empty">
            <h2>Una biblioteca por descubrir</h2>
            <p>Próximamente vas a encontrar los materiales del club en este espacio.</p>
          </div>
        )}

        {!loading && !error && books.length > 0 && filteredBooks.length === 0 && (
          <p>No encontramos materiales con esos filtros.</p>
        )}

        {!loading && !error && filteredBooks.length > 0 && (
          <div className="library-grid">
            {filteredBooks.slice(0, visibleCount).map((book) => (
              <article className="library-book" key={book.id}>
                <div className="library-book__cover">
                  {book.coverUrl ? (
                    <img src={book.coverUrl} alt={book.title} loading="lazy" />
                  ) : (
                    <span aria-hidden="true">✦</span>
                  )}
                </div>
                <div className="library-book__body">
                  <p className="library-book__system">{book.system || 'Rol'}</p>
                  <h2>{book.title}</h2>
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
        {!loading && !error && filteredBooks.length > visibleCount && (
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
          <LibraryPdfReader
            book={readingBook}
            onClose={() => setReadingBook(null)}
          />
        </Suspense>
      )}
    </main>
  );
}
