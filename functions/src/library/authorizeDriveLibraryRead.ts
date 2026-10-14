import {Firestore} from "firebase-admin/firestore";
import driveCatalog from "./driveCatalog.json";
const fileIds = new Set(driveCatalog.fileIds);

/**
 * Authorize a member to open one allowlisted Drive PDF.
 * @param {Firestore} db Database connection.
 * @param {string} uid Verified account identifier.
 * @param {string} bookId Imported book identifier.
 * @return {Promise<Object>} Canonical Drive viewer URLs.
 */
export async function authorizeDriveLibraryRead(
  db: Firestore,
  uid: string,
  bookId: string,
): Promise<{previewUrl: string; externalUrl: string}> {
  const match = /^drive_([A-Za-z0-9_-]{10,128})$/.exec(bookId);
  if (!match || !fileIds.has(match[1])) throw new Error("BOOK_NOT_AVAILABLE");
  const account = await db.collection("accounts").doc(uid).get();
  if (!account.exists) throw new Error("MEMBER_ACCESS_REQUIRED");
  const role = account.get("role");
  if (role !== "admin") {
    const memberId = account.get("memberId");
    if (role !== "member" || typeof memberId !== "string" ||
      !/^[A-Za-z0-9_-]{1,150}$/.test(memberId)) {
      throw new Error("MEMBER_ACCESS_REQUIRED");
    }
    const member = await db.collection("members").doc(memberId).get();
    if (!member.exists || member.get("status") !== "active") {
      throw new Error("MEMBER_ACCESS_REQUIRED");
    }
  }
  const fileId = match[1];
  return {
    previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    externalUrl: `https://drive.google.com/file/d/${fileId}/view`,
  };
}
