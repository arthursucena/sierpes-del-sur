import {Firestore, FieldValue} from "firebase-admin/firestore";
import {buildLibrarySearchIndex, buildLibraryTitleSort} from "./librarySearchIndex";

export interface LibraryBookInput {
  title: string;
  system: string;
  category: string;
  description: string;
  author: string;
  language: string;
  coverUrl: string | null;
  officialUrl: string | null;
  access: "catalog" | "public" | "members";
  published: boolean;
}

export interface CreateLibraryBookResult {
  bookId: string;
  published: boolean;
}

const categories = [
  "reglamento",
  "aventura",
  "escenario",
  "suplemento",
  "otro",
];

/** Validates an optional HTTPS URL. */
function validOptionalUrl(value: string | null): boolean {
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

/** Validates the length of a text field. */
function validText(value: string, max: number, required = false): boolean {
  return typeof value === "string" &&
    value.trim().length <= max &&
    (!required || value.trim().length > 0);
}

/** Creates a library book after verifying administrator access. */
export async function createLibraryBookService(
  db: Firestore,
  adminUid: string,
  input: LibraryBookInput,
): Promise<CreateLibraryBookResult> {
  if (!adminUid.trim()) {
    throw new Error("UNAUTHENTICATED");
  }

  if (
    !validText(input.title, 160, true) ||
    !validText(input.system, 100, true) ||
    !validText(input.description, 3000) ||
    !validText(input.author, 160) ||
    !validText(input.language, 40) ||
    !categories.includes(input.category) ||
    !["catalog", "public", "members"].includes(input.access) ||
    typeof input.published !== "boolean" ||
    !validOptionalUrl(input.coverUrl) ||
    !validOptionalUrl(input.officialUrl)
  ) {
    throw new Error("INVALID_LIBRARY_BOOK");
  }

  const accountRef = db.collection("accounts").doc(adminUid);
  const bookRef = db.collection("libraryBooks").doc();

  return db.runTransaction(async (transaction) => {
    const account = await transaction.get(accountRef);

    if (!account.exists || account.get("role") !== "admin") {
      throw new Error("ADMIN_REQUIRED");
    }

    transaction.create(bookRef, {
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
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      bookId: bookRef.id,
      published: input.published,
    };
  });
}
