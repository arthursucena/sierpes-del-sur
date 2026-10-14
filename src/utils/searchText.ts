/** Case- and accent-insensitive matching for Spanish names, titles and systems. */
export function normalizeSearchText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLocaleLowerCase('es');
}
