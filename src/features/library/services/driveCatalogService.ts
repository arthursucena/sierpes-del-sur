import type { LibraryBook, LibraryCategory } from '../types/library';
const categories = new Set<LibraryCategory>([
  'reglamento',
  'aventura',
  'escenario',
  'suplemento',
  'otro',
]);
let cached: Promise<LibraryBook[]> | null = null;

/** The imported catalog is static metadata; no Firestore reads or binary copies. */
export function getDriveCatalog(): Promise<LibraryBook[]> {
  if (!cached) {
    cached = fetch('/data/drive-library-catalog.json', { cache: 'no-cache' })
      .then(async (response) => {
        if (!response.ok) throw new Error('No pudimos cargar el catálogo importado.');
        const value: unknown = await response.json();
        if (
          !value ||
          typeof value !== 'object' ||
          !('books' in value) ||
          !Array.isArray(value.books)
        )
          throw new Error('El catálogo importado no es válido.');
        return value.books.map((item: unknown): LibraryBook => {
          if (!item || typeof item !== 'object')
            throw new Error('El libro importado no es válido.');
          const data = item as Record<string, unknown>;
          const source = data.source as Record<string, unknown> | undefined;
          if (
            !source ||
            source.provider !== 'google-drive' ||
            typeof source.fileId !== 'string' ||
            !/^[A-Za-z0-9_-]{10,128}$/.test(source.fileId) ||
            data.id !== `drive_${source.fileId}` ||
            typeof data.title !== 'string' ||
            typeof data.system !== 'string'
          )
            throw new Error('El libro importado no es válido.');
          return {
            id: data.id as string,
            title: data.title,
            system: data.system,
            category: categories.has(data.category as LibraryCategory)
              ? (data.category as LibraryCategory)
              : 'otro',
            description: '',
            author: '',
            language: '',
            coverUrl: null,
            officialUrl: null,
            access: 'members',
            hasPdf: true,
            source: {
              provider: 'google-drive',
              fileId: source.fileId,
              ...(typeof source.collectionPath === 'string'
                ? { collectionPath: source.collectionPath }
                : {}),
            },
          };
        });
      })
      .catch((error) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}
