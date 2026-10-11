import {FieldValue, Firestore} from "firebase-admin/firestore";
import {LibraryBookInput} from "./createLibraryBookService";
import {buildLibrarySearchIndex, buildLibraryTitleSort} from "./librarySearchIndex";

export type LibraryAction = "list" | "update" | "publish" | "delete";

export interface ManageLibraryRequest {
  action: LibraryAction;
  bookId?: string;
  book?: LibraryBookInput;
  published?: boolean;
}

const categories = [
  "reglamento", "aventura", "escenario", "suplemento", "otro",
];

function validUrl(value: string | null): boolean {
  if (value === null) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

function validText(value: string, max: number, required = false): boolean {
  return typeof value === "string" &&
    value.trim().length <= max &&
    (!required || value.trim().length > 0);
}

function validBook(input: LibraryBookInput): boolean {
  return Boolean(input) &&
    validText(input.title, 160, true) &&
    validText(input.system, 100, true) &&
    validText(input.description, 3000) &&
    validText(input.author, 160) &&
    validText(input.language, 40) &&
    categories.includes(input.category) &&
    ["catalog", "public", "members"].includes(input.access) &&
    typeof input.published === "boolean" &&
    validUrl(input.coverUrl) &&
    validUrl(input.officialUrl);
}

function bookFields(input: LibraryBookInput) {
  return {
    searchTokens: buildLibrarySearchIndex(input),
    titleSort: buildLibraryTitleSort(input.title),
    title: input.title.trim(),
    system: input.system.trim(),
    category: input.category,
    description: input.description.trim(),
    author: input.author.trim(),
    language: input.language.trim(),
    coverUrl: input.coverUrl,
    officialUrl: input.officialUrl,
    access: input.access,
    published: input.published,
    updatedAt: FieldValue.serverTimestamp(),
  };
}

/** Manages library metadata for verified administrators only. */
export async function manageLibraryBooksService(
  db: Firestore,
  uid: string,
  request: ManageLibraryRequest,
) {
  if (!uid.trim()) throw new Error("UNAUTHENTICATED");

  const account = await db.collection("accounts").doc(uid).get();
  if (!account.exists || account.get("role") !== "admin") {
    throw new Error("ADMIN_REQUIRED");
  }

  if (request.action === "list") {
    const snapshot = await db.collection("libraryBooks").get();
    return {
      books: snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })),
    };
  }

  const id = request.bookId;
  if (!id || !/^[A-Za-z0-9_-]{1,150}$/.test(id)) {
    throw new Error("INVALID_BOOK_ID");
  }

  const ref = db.collection("libraryBooks").doc(id);

  if (request.action === "update") {
    if (!request.book || !validBook(request.book)) {
      throw new Error("INVALID_LIBRARY_BOOK");
    }

    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("BOOK_NOT_FOUND");
      transaction.update(ref, bookFields(request.book!));
    });

    return {bookId: id, updated: true};
  }

  if (request.action === "publish") {
    if (typeof request.published !== "boolean") {
      throw new Error("INVALID_PUBLICATION");
    }

    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("BOOK_NOT_FOUND");
      transaction.update(ref, {
        published: request.published,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    return {bookId: id, published: request.published};
  }

  if (request.action === "delete") {
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("BOOK_NOT_FOUND");
      transaction.delete(ref);
    });

    return {bookId: id, deleted: true};
  }

  throw new Error("INVALID_ACTION");
}
