import type { Plugin } from 'vite';
import { readDrivePdf } from './readDrivePdf.js';

/** The same endpoint runs locally; emulator routing exists only in Vite's dev server. */
export function libraryReaderDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'library-reader-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (incoming, outgoing, next) => {
        if (incoming.url?.split('?')[0] !== '/api/library/read') return next();
        const controller = new AbortController();
        incoming.on('aborted', () => controller.abort());
        outgoing.on('close', () => {
          if (!outgoing.writableEnded) controller.abort();
        });
        const headers = new Headers();
        for (const [key, value] of Object.entries(incoming.headers)) {
          if (typeof value === 'string') headers.set(key, value);
        }
        const request = new Request(`http://localhost${incoming.url}`, {
          method: incoming.method,
          headers,
          signal: controller.signal,
        });
        const fetcher: typeof fetch = (input, options) => {
          let url = String(input);
          if (env.VITE_USE_FIREBASE_EMULATORS === 'true') {
            url = url.replace(
              'https://identitytoolkit.googleapis.com/',
              'http://127.0.0.1:9099/identitytoolkit.googleapis.com/',
            );
            url = url.replace('https://firestore.googleapis.com/', 'http://127.0.0.1:8080/');
          }
          return fetch(url, options);
        };
        const response = await readDrivePdf(request, fetcher, env);
        outgoing.statusCode = response.status;
        response.headers.forEach((value, name) => outgoing.setHeader(name, value));
        outgoing.end(Buffer.from(await response.arrayBuffer()));
      });
    },
  };
}
