import {initializeApp, deleteApp} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import {beforeAll, afterAll, describe, it, expect} from "vitest";
import {authorizeDriveLibraryRead} from "../../src/library/authorizeDriveLibraryRead";
import catalog from "../../src/library/driveCatalog.json";
const app=initializeApp({projectId: `demo-drive-${Date.now()}`}, `drive-${Date.now()}`);
const db=getFirestore(app);
const id=`drive_${catalog.fileIds[0]}`;
beforeAll(async ()=>{
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Isolated emulator required");
  await db.collection("accounts").doc("admin").set({role: "admin"});
  await db.collection("accounts").doc("active").set({role: "member", memberId: "active"});
  await db.collection("accounts").doc("inactive").set({role: "member", memberId: "inactive"});
  await db.collection("accounts").doc("visitor").set({role: "visitor"});
  await db.collection("accounts").doc("unlinked").set({role: "member"});
  await db.collection("members").doc("active").set({status: "active"});
  await db.collection("members").doc("inactive").set({status: "inactive"});
});
afterAll(async ()=>{
  await db.recursiveDelete(db.collection("accounts")); await db.recursiveDelete(db.collection("members")); await deleteApp(app);
});
describe("Drive reader access", ()=>{
  it("allows an admin or linked active member to open an allowlisted file", async ()=>{
    for (const uid of ["admin", "active"]) {
      const result=await authorizeDriveLibraryRead(db, uid, id); expect(result.previewUrl).toBe(`https://drive.google.com/file/d/${catalog.fileIds[0]}/preview`);
    }
  });
  it("denies inactive, visitor, missing and unlinked accounts", async ()=>{
    for (const uid of ["inactive", "visitor", "missing", "unlinked"]) await expect(authorizeDriveLibraryRead(db, uid, id)).rejects.toThrow("MEMBER_ACCESS_REQUIRED");
  });
  it("denies arbitrary Drive IDs and injected document paths", async ()=>{
    for (const book of ["drive_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "../accounts/admin", "https://example.com/file"]) await expect(authorizeDriveLibraryRead(db, "admin", book)).rejects.toThrow("BOOK_NOT_AVAILABLE");
  });
  it("does not create library documents while authorizing reading", async ()=>{
    await authorizeDriveLibraryRead(db, "active", id);
    expect((await db.collection("libraryBooks").get()).empty).toBe(true);
  });
});
