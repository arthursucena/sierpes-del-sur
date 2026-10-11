import {getAuth} from "firebase-admin/auth";
import {getFirestore} from "firebase-admin/firestore";
import {getStorage} from "firebase-admin/storage";
import {onRequest} from "firebase-functions/v2/https";
import {authorizeLibraryRead} from "./authorizeLibraryRead";

export const readLibraryPdf = onRequest(
  {cors: true},
  async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.status(405).send("Method not allowed");
      return;
    }

    const bookId = req.query.bookId;

    if (typeof bookId !== "string") {
      res.status(400).send("Invalid book ID");
      return;
    }

    let uid: string | null = null;
    const header = req.headers.authorization;

    if (header?.startsWith("Bearer ")) {
      try {
        const token = await getAuth().verifyIdToken(header.slice(7), true);
        if (token.email_verified !== true) {
          res.status(403).send("Email verification required");
          return;
        }
        uid = token.uid;
      } catch {
        res.status(401).send("Invalid authentication");
        return;
      }
    }

    let path: string;

    try {
      const result = await authorizeLibraryRead(getFirestore(), {bookId, uid});
      path = result.path;
    } catch {
      res.status(403).send("Document unavailable");
      return;
    }

    const file = getStorage().bucket().file(path);

    try {
      const [metadata] = await file.getMetadata();
      const size = Number(metadata.size);

      if (!Number.isSafeInteger(size) || size <= 0) {
        res.status(500).send("Invalid file metadata");
        return;
      }

      const range = req.headers.range;
      let start = 0;
      let end = size - 1;

      if (range) {
        const match = /^bytes=(\\d*)-(\\d*)$/.exec(range);

        if (!match || (!match[1] && !match[2])) {
          res.status(416).set("Content-Range", `bytes */${size}`).end();
          return;
        }

        if (!match[1]) {
          const suffix = Number(match[2]);
          if (!Number.isSafeInteger(suffix) || suffix <= 0) {
            res.status(416).set("Content-Range", `bytes */${size}`).end();
            return;
          }
          start = Math.max(0, size - suffix);
        } else {
          start = Number(match[1]);
          end = match[2] ? Number(match[2]) : size - 1;
        }

        if (!Number.isSafeInteger(start) ||
            !Number.isSafeInteger(end) ||
            start >= size || end < start) {
          res.status(416).set("Content-Range", `bytes */${size}`).end();
          return;
        }

        end = Math.min(end, size - 1);
      }

      // Limit each range response to 1 MiB.
      // A request without Range must return the complete document.
      if (range) {
        end = Math.min(end, start + 1024 * 1024 - 1);
      }

      res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "Accept-Ranges": "bytes",
        "X-Content-Type-Options": "nosniff",
        "Content-Length": String(end - start + 1),
      });

      if (range) {
        res.status(206);
        res.set("Content-Range", `bytes ${start}-${end}/${size}`);
      } else {
        res.status(200);
      }

      if (req.method === "HEAD") {
        res.end();
        return;
      }

      const stream = file.createReadStream({start, end});
      stream.on("error", () => {
        if (!res.headersSent) res.status(500).end();
        else res.destroy();
      });
      stream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(500).send("Unable to read document");
      }
    }
  },
);
