import {describe, expect, it, vi} from "vitest";

import {
  createLibraryBookService,
  type LibraryBookInput,
} from "../../src/library/createLibraryBookService";

const validBook: LibraryBookInput = {
  title: "Manual del aventurero",
  system: "Dungeons & Dragons",
  category: "reglamento",
  description: "Un libro para comenzar a jugar.",
  author: "Editorial de ejemplo",
  language: "es",
  coverUrl: null,
  officialUrl: "https://example.com/manual",
  access: "catalog",
  published: false,
};

/** Creates a minimal Firestore transaction mock. */
function makeDb(role: string | null) {
  const create = vi.fn();
  const get = vi.fn().mockResolvedValue({
    exists: role !== null,
    get: vi.fn().mockReturnValue(role),
  });

  const doc = vi.fn().mockReturnValue({id: "book-123"});
  const collection = vi.fn().mockReturnValue({doc});
  const runTransaction = vi.fn(async (callback) =>
    callback({get, create}),
  );

  return {
    db: {collection, runTransaction},
    create,
    get,
  };
}

describe("createLibraryBookService", () => {
  it("allows administrators to create a draft", async () => {
    const {db, create} = makeDb("admin");

    const result = await createLibraryBookService(
      db as never,
      "admin-uid",
      validBook,
    );

    expect(result).toEqual({
      bookId: "book-123",
      published: false,
    });

    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls[0][1]).toMatchObject({
      title: validBook.title,
      published: false,
      searchTokens: expect.arrayContaining([
        "manual",
        "aventurero",
        "dungeons",
        "dragons",
        "editorial",
      ]),
    });
  });

  it("rejects non-administrators", async () => {
    const {db, create} = makeDb("member");

    await expect(
      createLibraryBookService(db as never, "member-uid", validBook),
    ).rejects.toThrow("ADMIN_REQUIRED");

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects missing accounts", async () => {
    const {db, create} = makeDb(null);

    await expect(
      createLibraryBookService(db as never, "unknown-uid", validBook),
    ).rejects.toThrow("ADMIN_REQUIRED");

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects invalid book data", async () => {
    const {db, create} = makeDb("admin");

    await expect(
      createLibraryBookService(db as never, "admin-uid", {
        ...validBook,
        title: "",
      }),
    ).rejects.toThrow("INVALID_LIBRARY_BOOK");

    expect(create).not.toHaveBeenCalled();
  });

  it("rejects non-HTTPS external URLs", async () => {
    const {db, create} = makeDb("admin");

    await expect(
      createLibraryBookService(db as never, "admin-uid", {
        ...validBook,
        officialUrl: "javascript:alert(1)",
      }),
    ).rejects.toThrow("INVALID_LIBRARY_BOOK");

    expect(create).not.toHaveBeenCalled();
  });

  it("allows administrators to publish a valid book", async () => {
    const {db, create} = makeDb("admin");

    const result = await createLibraryBookService(
      db as never,
      "admin-uid",
      {...validBook, published: true},
    );

    expect(result.published).toBe(true);
    expect(create).toHaveBeenCalledOnce();
  });
});
