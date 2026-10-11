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

const app = initializeApp(
  {projectId: "sierpes-del-sur"},
  "library-search-migration-preview"
);

const db = getFirestore(app);

const PAGE_SIZE = 100;

const stats = {
  scanned: 0,
  missing: 0,
  outdated: 0,
  current: 0,
};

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

    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();

    if (snapshot.empty) break;

    for (const doc of snapshot.docs) {
      stats.scanned++;

      const data = doc.data();

      const expected = buildLibrarySearchIndex({
        title: typeof data.title === "string" ? data.title : "",
        system: typeof data.system === "string" ? data.system : "",
        author: typeof data.author === "string" ? data.author : "",
        description: typeof data.description === "string" ?
          data.description : "",
      });

      if (!Array.isArray(data.searchTokens)) {
        stats.missing++;
        console.log(`[MISSING] ${doc.id} | ${data.title ?? ""}`);
      } else if (!equalTokens(data.searchTokens, expected)) {
        stats.outdated++;
        console.log(`[OUTDATED] ${doc.id} | ${data.title ?? ""}`);
      } else {
        stats.current++;
      }
    }

    cursor = snapshot.docs.at(-1);

    if (snapshot.size < PAGE_SIZE) break;
  }

  console.log("\n=== LIBRARY SEARCH INDEX PREVIEW ===");
  console.log(`Scanned: ${stats.scanned}`);
  console.log(`Missing index: ${stats.missing}`);
  console.log(`Outdated index: ${stats.outdated}`);
  console.log(`Already current: ${stats.current}`);
  console.log(`Would update: ${stats.missing + stats.outdated}`);
  console.log("Mode: READ ONLY");
  console.log("Writes performed: 0");
} finally {
  await deleteApp(app);
}
