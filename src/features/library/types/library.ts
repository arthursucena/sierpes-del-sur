export type LibraryCategory = 'reglamento' | 'aventura' | 'escenario' | 'suplemento' | 'otro';

export type LibraryAccess = 'catalog' | 'public' | 'members';

export interface LibraryBook {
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
  hasPdf: boolean;
  source?: { provider: 'google-drive'; fileId: string; collectionPath?: string };
}
