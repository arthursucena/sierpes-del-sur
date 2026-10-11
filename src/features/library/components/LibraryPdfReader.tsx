import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import { firebaseAuth } from '../../../services/firebase/auth';
import type { LibraryBook } from '../types/library';

GlobalWorkerOptions.workerSrc = workerUrl;

interface Props {
  book: LibraryBook;
  onClose: () => void;
}

function getReaderUrl(bookId: string): string {
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const emulator = import.meta.env.DEV &&
    import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

  const base = emulator
    ? `http://127.0.0.1:5001/${projectId}/southamerica-east1/readLibraryPdf`
    : `https://southamerica-east1-${projectId}.cloudfunctions.net/readLibraryPdf`;

  return `${base}?bookId=${encodeURIComponent(bookId)}`;
}

export function LibraryPdfReader({ book, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const documentRef = useRef<PDFDocumentProxy | null>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof getDocument> | null = null;

    async function load() {
      setLoading(true);
      setError('');
      setDocument(null);
      setPageNumber(1);

      try {
        const user = firebaseAuth.currentUser;
        const token = book.access === 'members' && user
          ? await user.getIdToken()
          : null;

        if (book.access === 'members' && !token) {
          throw new Error('Iniciá sesión para leer este libro.');
        }

        if (cancelled) return;

        task = getDocument({
          url: getReaderUrl(book.id),
          httpHeaders: token ? { Authorization: `Bearer ${token}` } : {},
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: true,
        });

        const pdf = await task.promise;

        if (cancelled) {
          await task?.destroy();
          return;
        }

        documentRef.current = pdf;
        setDocument(pdf);
      } catch (cause) {
        if (!cancelled) {
          console.error('PDF reader error:', cause);
          setError(
            cause instanceof Error && cause.message.startsWith('Iniciá sesión')
              ? cause.message
              : 'No pudimos abrir el documento. Verificá tu acceso e intentá nuevamente.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      if (task) void task.destroy();
      documentRef.current = null;
    };
  }, [book.id, book.access]);

  useEffect(() => {
    if (!document) return;

    let cancelled = false;
    let renderTask: ReturnType<
      Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']
    > | null = null;

    async function renderPage() {
      try {
        const page = await document!.getPage(pageNumber);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const viewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(
          280,
          Math.min(window.innerWidth - 48, 1000),
        );
        const scale = availableWidth / viewport.width;
        const scaledViewport = page.getViewport({ scale });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(scaledViewport.width * pixelRatio);
        canvas.height = Math.floor(scaledViewport.height * pixelRatio);
        canvas.style.width = `${scaledViewport.width}px`;
        canvas.style.height = `${scaledViewport.height}px`;

        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');

        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport: scaledViewport,
          transform: pixelRatio === 1
            ? undefined
            : [pixelRatio, 0, 0, pixelRatio, 0, 0],
        });

        await renderTask.promise;
      } catch (cause) {
        if (!cancelled && !(cause instanceof Error &&
            cause.name === 'RenderingCancelledException')) {
          console.error('PDF page render error:', cause);
          setError('No pudimos mostrar esta página.');
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, pageNumber]);

  return (
    <section className="library-reader" role="dialog" aria-modal="true"
      aria-label={`Lector: ${book.title}`}>
      <header className="library-reader__header">
        <h2>{book.title}</h2>
        <div className="library-reader__controls">
          <button type="button" onClick={() => setPageNumber((n) => Math.max(1, n - 1))}
            disabled={!document || pageNumber <= 1}>
            ←
          </button>
          <span>
            {document ? `${pageNumber} / ${document.numPages}` : '—'}
          </span>
          <button type="button"
            onClick={() => setPageNumber((n) => Math.min(document?.numPages ?? n, n + 1))}
            disabled={!document || pageNumber >= document.numPages}>
            →
          </button>
          <button type="button" onClick={onClose} aria-label="Cerrar lector">
            Cerrar ✕
          </button>
        </div>
      </header>
      <div className="library-reader__content">
        {loading && <p role="status">Abriendo libro...</p>}
        {error && <p className="library-reader__error" role="alert">{error}</p>}
        {document && <canvas ref={canvasRef} className="library-reader__canvas" />}
      </div>
    </section>
  );
}
