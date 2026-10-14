import type { Plugin } from 'vite';

/** Development APIs are restricted to explicitly enabled local emulators. */
export function apiDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'club-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (incoming, outgoing, next) => {
        const path = incoming.url?.split('?')[0] ?? '';
        if (!path.startsWith('/api/rpc/') && path !== '/api/reservations/request' && path !== '/api/library/storage-read') return next();
        if (env.VITE_USE_FIREBASE_EMULATORS !== 'true') {
          outgoing.statusCode = 503;
          outgoing.setHeader('Content-Type', 'application/json');
          outgoing.end(JSON.stringify({ error: { code: 'unavailable', message: 'Configurá los emuladores locales para usar la API de desarrollo.' } }));
          return;
        }
        if (!env.VITE_FIREBASE_PROJECT_ID) {
          outgoing.statusCode = 503;
          outgoing.end();
          return;
        }
        process.env.FIREBASE_PROJECT_ID = env.VITE_FIREBASE_PROJECT_ID;
        process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
        process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
        try {
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of incoming) {
            const bytes = Buffer.from(chunk);
            size += bytes.length;
            if (size > 128 * 1024) {
              outgoing.statusCode = 413;
              outgoing.end();
              return;
            }
            chunks.push(bytes);
          }
          const headers = new Headers();
          for (const [name, value] of Object.entries(incoming.headers)) {
            if (typeof value === 'string') headers.set(name, value);
          }
          const method = incoming.method ?? 'GET';
          const request = new Request(`http://${incoming.headers.host ?? 'localhost'}${incoming.url}`, {
            method, headers,
            ...(method !== 'GET' && method !== 'HEAD' ? { body: Buffer.concat(chunks) } : {}),
          });
          const { handleApiRequest } = await server.ssrLoadModule('/server/api/index.ts') as {
            handleApiRequest: (request: Request, operation?: string) => Promise<Response>;
          };
          const response: Response = path === '/api/library/storage-read'
            ? await (await server.ssrLoadModule('/server/storage/readPdf.ts')).readStoredPdf(request)
            : await handleApiRequest(request, path === '/api/reservations/request' ? 'requestTableReservation' : undefined);
          outgoing.statusCode = response.status;
          response.headers.forEach((value, name) => outgoing.setHeader(name, value));
          outgoing.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          outgoing.statusCode = 503;
          outgoing.end(JSON.stringify({ error: { code: 'unavailable', message: 'La API local no está disponible.' } }));
        }
      });
    },
  };
}
