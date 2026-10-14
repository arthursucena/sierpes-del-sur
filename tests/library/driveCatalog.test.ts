import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const catalog = JSON.parse(
  readFileSync(new URL('../../public/data/drive-library-catalog.json', import.meta.url), 'utf8'),
);
const allowed = JSON.parse(
  readFileSync(new URL('../../functions/src/library/driveCatalog.json', import.meta.url), 'utf8'),
);
describe('static Drive library integrity', () => {
  it('includes all inventoried PDFs with unique stable IDs', () => {
    expect(catalog.books).toHaveLength(2803);
    expect(new Set(catalog.books.map((book: { id: string }) => book.id)).size).toBe(2803);
    expect(catalog.sourceFolder).toBe('1iuJmWaKWrfUlPrEykO5ZVlJCUesC9_9G');
  });
  it('matches the server allowlist and has no binary or Firebase Storage sources', () => {
    expect(
      catalog.books.map((book: { source: { fileId: string } }) => book.source.fileId).sort(),
    ).toEqual([...allowed.fileIds].sort());
    for (const book of catalog.books) {
      expect(book.access).toBe('members');
      expect(book.id).toBe(`drive_${book.source.fileId}`);
      expect(book.source.provider).toBe('google-drive');
      expect(book).not.toHaveProperty('pdf');
      expect(book).not.toHaveProperty('downloadUrl');
    }
  });
});
