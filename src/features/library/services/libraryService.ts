import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type { LibraryBook, LibraryCategory, LibraryAccess } from '../types/library';

const categories: LibraryCategory[] = [
  'reglamento', 'aventura', 'escenario', 'suplemento', 'otro',
];

const accessTypes: LibraryAccess[] = ['catalog', 'public', 'members'];

function parseBook(id: string, data: Record<string, unknown>): LibraryBook {
  const category = categories.includes(data.category as LibraryCategory)
    ? data.category as LibraryCategory
    : 'otro';

  const access = accessTypes.includes(data.access as LibraryAccess)
    ? data.access as LibraryAccess
    : 'catalog';

  return {
    id,
    title: typeof data.title === 'string' ? data.title : '',
    system: typeof data.system === 'string' ? data.system : '',
    category,
    description: typeof data.description === 'string' ? data.description : '',
    author: typeof data.author === 'string' ? data.author : '',
    language: typeof data.language === 'string' ? data.language : '',
    coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : null,
    officialUrl: typeof data.officialUrl === 'string' ? data.officialUrl : null,
    access,
    hasPdf:
      typeof data.pdf === 'object' &&
      data.pdf !== null &&
      !Array.isArray(data.pdf) &&
      ((data.pdf as Record<string, unknown>).path === `libraryBooks/${id}/source.pdf` ||
        ((data.pdf as Record<string, unknown>).provider === 'supabase' &&
         new RegExp(`^libraryBooks/${id}/[a-f0-9-]{36}\\.pdf$`).test(String((data.pdf as Record<string, unknown>).path)))),
  };
}

export async function getPublicLibraryBooks(): Promise<LibraryBook[]> {
  const booksQuery = query(
    collection(firestore, 'libraryBooks'),
    where('published', '==', true),
  );

  const snapshot = await getDocs(booksQuery);

  return snapshot.docs
    .map((document) => parseBook(document.id, document.data()))
    .filter((book) => book.title.trim().length > 0)
    .sort((a, b) => a.title.localeCompare(b.title, 'es'));
}


export function subscribeToPublicLibraryBooks(
  onBooks: (books: LibraryBook[]) => void,
  onError: (error: Error) => void,
): () => void {
  const booksQuery = query(
    collection(firestore, 'libraryBooks'),
    where('published', '==', true),
  );

  return onSnapshot(
    booksQuery,
    (snapshot) => {
      const books = snapshot.docs
        .map((document) => parseBook(document.id, document.data()))
        .filter((book) => book.title.trim().length > 0)
        .sort((a, b) => a.title.localeCompare(b.title, 'es'));

      onBooks(books);
    },
    onError,
  );
}


export interface LibraryBooksPage {
  books: LibraryBook[];
  cursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const LIBRARY_PAGE_SIZE = 24;

/**
 * Reads one page of published books from Firestore.
 * The existing realtime subscription remains unchanged.
 *
 * Pagination follows the normalized titleSort field.
 */
export async function getPublicLibraryBooksPage(
  after: QueryDocumentSnapshot<DocumentData> | null = null,
): Promise<LibraryBooksPage> {
  const baseQuery = query(
    collection(firestore, 'libraryBooks'),
    where('published', '==', true),
    orderBy('titleSort', 'asc'),
    limit(LIBRARY_PAGE_SIZE + 1),
  );

  const pageQuery = after
    ? query(
        collection(firestore, 'libraryBooks'),
        where('published', '==', true),
        orderBy('titleSort', 'asc'),
        startAfter(after),
        limit(LIBRARY_PAGE_SIZE + 1),
      )
    : baseQuery;

  const snapshot = await getDocs(pageQuery);
  const visibleDocs = snapshot.docs.slice(0, LIBRARY_PAGE_SIZE);

  return {
    books: visibleDocs
      .map((document) => parseBook(document.id, document.data()))
      .filter((book) => book.title.trim().length > 0),
    cursor: visibleDocs.at(-1) ?? null,
    hasMore: snapshot.docs.length > LIBRARY_PAGE_SIZE,
  };
}
