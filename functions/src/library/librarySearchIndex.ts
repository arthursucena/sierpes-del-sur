/**
 * Normalizes text for library catalog search.
 * Keeps letters and numbers, removes accents and punctuation.
 */
export function normalizeLibrarySearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export interface LibrarySearchFields {
  title: string;
  system: string;
  author: string;
  description: string;
}

/**
 * Generates unique search tokens from the public book metadata.
 * This is an index preparation step, not a full-text search engine.
 */
export function buildLibrarySearchIndex(
  book: LibrarySearchFields,
): string[] {
  const MAX_TOKENS = 128;
  const MAX_TOKEN_LENGTH = 64;
  const tokens = new Set<string>();

  for (const field of [
    book.title,
    book.system,
    book.author,
    book.description,
  ]) {
    const normalized = normalizeLibrarySearch(field);

    for (const token of normalized.split(" ")) {
      if (
        token.length < 2 ||
        token.length > MAX_TOKEN_LENGTH
      ) {
        continue;
      }

      tokens.add(token);

      if (tokens.size >= MAX_TOKENS) {
        return [...tokens].sort();
      }
    }
  }

  return [...tokens].sort();
}


/**
 * Produces a stable, accent-insensitive title sorting key.
 * The original book title remains unchanged.
 */
export function buildLibraryTitleSort(title: string): string {
  return normalizeLibrarySearch(title);
}
