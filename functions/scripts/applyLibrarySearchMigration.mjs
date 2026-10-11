import {initializeApp, deleteApp} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const {buildLibrarySearchIndex} = require(
  "../lib/library/librarySearchIndex.js"
);

const host = process.env.FIRESTORE_EMULATOR_HOST;

if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host)) {
  throw new Error("LOCAL_FIRESTORE_EMULATOR_REQUIRED");
}

if (process.env.GCLOUD_PROJECT !== "sierpes-del-sur") {
  throw new Error("UNEXPECTED_PROJECT_ID");
}

if (process.argv[2] !== "--apply-emulator") {
  throw new Error("EXPLICIT_EMULATOR_CONFIRMATION_REQUIRED");
}

const app = initializeApp(
  {projectId: "sierpes-del-sur"},
  "library-search-migration"
);

const db = getFirestore(app);
const PAGE_SIZE = 100;
let scanned = 0;
let updated = 0;
let unchanged = 0;

function equalTokens(a, b) {
  return Array.isArray(a) &&
    a.length === b.length &&
    a.every((token, index) => token === b[index]);
}

try {
  let cursor = null;

  while (true) {
    let query = db.collection("libraryBooks")
      .orderBy("__name__")
      .limit(PAGE_SIZE);

    if (cursor) query = query.startAfter(cursor);

    const snapshot = await query.get();
    if (snapshot.empty) break;

    for (const doc of snapshot.docs) {
      scanned++;

      const data = doc.data();
      const expected = buildLibrarySearchIndex({
        title: typeof data.title === "string" ? data.title : "",
        system: typeof data.system === "string" ? data.system : "",
        author: typeof data.author === "string" ? data.author : "",
        description: typeof data.description === "string" ?
          data.description : "",
      });

      if (equalTokens(data.searchTokens, expected)) {
        unchanged++;
        continue;
      }

      await doc.ref.update({searchTokens: expected});
      updated++;
      console.log(`[INDEXED] ${doc.id} | ${data.title ?? ""}`);
    }

    cursor = snapshot.docs.at(-1);
    if (snapshot.size < PAGE_SIZE) break;
  }

  console.log("\n=== LIBRARY SEARCH MIGRATION ===");
  console.log(`Scanned: ${scanned}`);
  console.log(`Updated: ${updated}`);
  console.log(`Already current: ${unchanged}`);
  console.log("Environment: LOCAL EMULATOR");
} finally {
  await deleteApp(app);
}
