import {Firestore} from "firebase-admin/firestore";

export interface LibraryReadAuthorization {
  bookId: string;
  uid: string | null;
}

export async function authorizeLibraryRead(
  db: Firestore,
  input: LibraryReadAuthorization,
): Promise<{path: string; provider?: "supabase"; generation?: string}> {
  const {bookId, uid} = input;

  if (!/^[A-Za-z0-9_-]{1,150}$/.test(bookId)) {
    throw new Error("INVALID_BOOK_ID");
  }

  const book = await db.collection("libraryBooks").doc(bookId).get();

  if (!book.exists || book.get("published") !== true) {
    throw new Error("BOOK_NOT_AVAILABLE");
  }

  const access = book.get("access");

  if (access === "catalog" ||
      (access !== "public" && access !== "members")) {
    throw new Error("READ_NOT_ALLOWED");
  }

  const pdf = book.get("pdf");

  if (!pdf || typeof pdf !== "object" ||
      typeof pdf.path !== "string" ||
      (pdf.path !== `libraryBooks/${bookId}/source.pdf` &&
       !(pdf.provider === "supabase" && new RegExp(`^libraryBooks/${bookId}/[a-f0-9-]{36}\\.pdf$`).test(pdf.path)))) {
    throw new Error("PDF_NOT_AVAILABLE");
  }

  const result = {path: pdf.path, ...(pdf.provider === "supabase" ? {provider: "supabase" as const, generation: String(pdf.generation)} : {})};

  if (access === "public") {
    return result;
  }

  if (!uid) {
    throw new Error("AUTHENTICATION_REQUIRED");
  }

  const account = await db.collection("accounts").doc(uid).get();

  if (!account.exists) {
    throw new Error("MEMBER_ACCESS_REQUIRED");
  }

  const role = account.get("role");

  if (role === "admin") {
    return result;
  }

  if (role !== "member") {
    throw new Error("MEMBER_ACCESS_REQUIRED");
  }

  const memberId = account.get("memberId");

  if (typeof memberId !== "string" || !memberId.trim()) {
    throw new Error("MEMBER_ACCESS_REQUIRED");
  }

  const member = await db.collection("members").doc(memberId.trim()).get();

  if (!member.exists || member.get("status") !== "active") {
    throw new Error("MEMBER_ACCESS_REQUIRED");
  }

  return result;
}
