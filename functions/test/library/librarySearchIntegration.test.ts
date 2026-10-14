import {randomUUID} from "node:crypto";
import {deleteApp, initializeApp} from "firebase-admin/app";
import {Firestore, getFirestore} from "firebase-admin/firestore";
import {afterAll, beforeAll, describe, expect, it} from "vitest";

import {
  createLibraryBookService,
  type LibraryBookInput,
} from "../../src/library/createLibraryBookService";
import {
  manageLibraryBooksService,
} from "../../src/library/manageLibraryBooksService";

const projectId = "demo-sierpes-library-search-test";
const suffix = randomUUID().replace(/-/g, "");
const adminUid = `library-test-admin-${suffix}`;
const memberUid = `library-test-member-${suffix}`;

const app = initializeApp(
  {projectId},
  `library-search-integration-${suffix}`,
);

let db: Firestore;
const createdBookIds: string[] = [];

const book: LibraryBookInput = {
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

beforeAll(async () => {
  const host = process.env.FIRESTORE_EMULATOR_HOST;

  if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host)) {
    throw new Error(
      "LOCAL_FIRESTORE_EMULATOR_REQUIRED",
    );
  }

  db = getFirestore(app);

  await db.collection("accounts").doc(adminUid).create({
    role: "admin",
    email: `${adminUid}@example.invalid`,
  });

  await db.collection("accounts").doc(memberUid).create({
    role: "member",
    email: `${memberUid}@example.invalid`,
  });
});

afterAll(async () => {
  try {
    if (db) {
      for (const id of createdBookIds) {
        await db.collection("libraryBooks").doc(id).delete();
      }

      await db.collection("accounts").doc(adminUid).delete();
      await db.collection("accounts").doc(memberUid).delete();
    }
  } finally {
    await deleteApp(app);
  }
});

describe("library search index Firestore integration", () => {
  it("persists and updates search tokens with admin permissions", async () => {
    const created = await createLibraryBookService(
      db,
      adminUid,
      book,
    );

    createdBookIds.push(created.bookId);

    const ref = db.collection("libraryBooks").doc(created.bookId);
    const initial = await ref.get();

    expect(initial.exists).toBe(true);
    expect(initial.get("searchTokens")).toEqual(
      expect.arrayContaining(["manual", "dragon"]),
    );

    await manageLibraryBooksService(db, adminUid, {
      action: "update",
      bookId: created.bookId,
      book: {
        ...book,
        title: "Guía del Explorador",
      },
    });

    const updated = await ref.get();
    const tokens = updated.get("searchTokens") as string[];

    expect(tokens).toEqual(
      expect.arrayContaining(["guia", "explorador"]),
    );
    expect(tokens).not.toContain("dragon");

    await expect(
      manageLibraryBooksService(db, memberUid, {
        action: "update",
        bookId: created.bookId,
        book,
      }),
    ).rejects.toThrow("ADMIN_REQUIRED");

    const protectedBook = await ref.get();
    expect(protectedBook.get("title")).toBe("Guía del Explorador");
  });
});
