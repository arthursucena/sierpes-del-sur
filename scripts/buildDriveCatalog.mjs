import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Builds metadata only. This script never downloads PDFs or writes to Firebase.
const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/buildDriveCatalog.mjs <inventory.json>');
const inventory = JSON.parse(readFileSync(resolve(input), 'utf8'));
if (!inventory.complete || !Array.isArray(inventory.files) || typeof inventory.root !== 'string') {
  throw new Error('A complete Drive inventory is required.');
}
const pdfs = [
  ...new Map(
    inventory.files
      .filter((file) => file.mimeType === 'application/pdf')
      .map((file) => {
        if (
          !/^[A-Za-z0-9_-]{10,128}$/.test(file.id) ||
          typeof file.title !== 'string' ||
          !Array.isArray(file.sourcePath) ||
          file.sourcePath.some((segment) => typeof segment !== 'string')
        ) {
          throw new Error('Invalid inventory record.');
        }
        return [file.id, file];
      }),
  ).values(),
];
const books = pdfs
  .map((file) => {
    const title = file.title
      .replace(/\.pdf$/i, '')
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[ ._]+/, '')
      .trim();
    if (!title) throw new Error('A book title cannot be empty.');
    const collectionPath = file.sourcePath.slice(1).join(' / ');
    return {
      id: `drive_${file.id}`,
      title,
      system: file.sourcePath[0] || 'Otros sistemas',
      category: /reglamento|manual|libro b[aá]sico|core rule|rulebook/i.test(title)
        ? 'reglamento'
        : /aventura|adventure/i.test(title)
          ? 'aventura'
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
        fileId: file.id,
        ...(collectionPath ? { collectionPath } : {}),
      },
    };
  })
  .sort((a, b) => a.title.localeCompare(b.title, 'es'));
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(resolve(root, 'public/data'), { recursive: true });
writeFileSync(
  resolve(root, 'public/data/drive-library-catalog.json'),
  JSON.stringify({ version: 1, sourceFolder: inventory.root, books }),
);
writeFileSync(
  resolve(root, 'functions/src/library/driveCatalog.json'),
  JSON.stringify({ fileIds: pdfs.map((file) => file.id) }),
);
console.log(`Linked ${books.length} PDFs. No binary files copied.`);
