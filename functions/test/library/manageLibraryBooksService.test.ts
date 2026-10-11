import {describe, expect, it, vi} from "vitest";

import {
  manageLibraryBooksService,
} from "../../src/library/manageLibraryBooksService";
import type {
  LibraryBookInput,
} from "../../src/library/createLibraryBookService";

const validBook: LibraryBookInput = {
  title: "Manual del Dragón",
  system: "Dungeons & Dragons",
  category: "reglamento",
  description: "Una aventura fantástica.",
  author: "Editorial de ejemplo",
  language: "es",
  coverUrl: null,
  officialUrl: null,
  access: "catalog",
  published: false,
};

function makeDb(role: string | null, bookExists = true) {
  const update = vi.fn();
  const get = vi.fn().mockResolvedValue({
    exists: bookExists,
  });
  const accountGet = vi.fn().mockResolvedValue({
    exists: role !== null,
    get: vi.fn().mockReturnValue(role),
  });

  const accountRef = {get: accountGet};
  const bookRef = {id: "book-123"};

  const collection = vi.fn((name: string) => ({
    doc: vi.fn(() => name === "accounts" ? accountRef : bookRef),
  }));

  const runTransaction = vi.fn(async (callback) =>
    callback({get, update}),
  );

  return {
    db: {collection, runTransaction},
    update,
    runTransaction,
  };
}

describe("manageLibraryBooksService search indexing", () => {
  it("recalculates search tokens when an administrator edits a book", async () => {
    const {db, update} = makeDb("admin");

    await manageLibraryBooksService(db as never, "admin-uid", {
      action: "update",
      bookId: "book-123",
      book: {
        ...validBook,
        title: "Guía del Explorador",
      },
    });

    expect(update).toHaveBeenCalledOnce();

    const fields = update.mock.calls[0][1];

    expect(fields.searchTokens).toEqual(
      expect.arrayContaining(["guia", "explorador"]),
    );
    expect(fields.searchTokens).not.toContain("dragon");
    expect(fields.title).toBe("Guía del Explorador");
  });

  it("rejects edits from non-administrators", async () => {
    const {db, update, runTransaction} = makeDb("member");

    await expect(
      manageLibraryBooksService(db as never, "member-uid", {
        action: "update",
        bookId: "book-123",
        book: validBook,
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");

    expect(update).not.toHaveBeenCalled();
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it("rejects edits from accounts that do not exist", async () => {
    const {db, update} = makeDb(null);

    await expect(
      manageLibraryBooksService(db as never, "unknown-uid", {
        action: "update",
        bookId: "book-123",
        book: validBook,
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");

    expect(update).not.toHaveBeenCalled();
  });

  it("does not update books that do not exist", async () => {
    const {db, update} = makeDb("admin", false);

    await expect(
      manageLibraryBooksService(db as never, "admin-uid", {
        action: "update",
        bookId: "book-123",
        book: validBook,
      }),
    ).rejects.toThrow("BOOK_NOT_FOUND");

    expect(update).not.toHaveBeenCalled();
  });
});
