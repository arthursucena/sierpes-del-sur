import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import { firebaseAuth } from '../../../services/firebase/auth';
import { useAuth } from '../../auth/hooks/useAuth';
import { createDrivePdfTransport, DRIVE_PDF_CHUNK_BYTES } from '../services/drivePdfTransport';
import type { LibraryBook } from '../types/library';

GlobalWorkerOptions.workerSrc = workerUrl;

interface Props {
  book: LibraryBook;
  onClose: () => void;
}


export function LibraryPdfReader({ book, onClose }: Props) {
  const { user } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const previous = window.document.activeElement;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<typeof getDocument> | null = null;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');
      setDocument(null);
      setLoadedUid(null);
      setPageNumber(1);

      try {
        const currentUser = firebaseAuth.currentUser;
        const token =
          book.access === 'members' && currentUser?.emailVerified
            ? await currentUser.getIdToken()
            : null;

        if (book.access === 'members' && !token) {
          throw new Error('Ingresá con tu cuenta verificada para leer este material.');
        }

        if (cancelled) return;

        const isDrive = book.source?.provider === 'google-drive';
        const range = await createDrivePdfTransport(
          book.id, currentUser?.uid ?? null, controller,
          cause => {
            if (!cancelled) setError(cause.message);
            void task?.destroy();
          },
          isDrive ? '/api/library/read' : '/api/library/storage-read',
        );
        if (cancelled) { range.abort(); return; }
        task = getDocument({
          range, rangeChunkSize: DRIVE_PDF_CHUNK_BYTES,
          disableAutoFetch: true, disableStream: true,
        });

        const pdf = await task.promise;

        if (cancelled) {
          await task?.destroy();
          return;
        }

        setLoadedUid(currentUser?.uid ?? null);
        setDocument(pdf);
      } catch (cause) {
        if (!cancelled) {
          console.error('PDF reader error:', cause);
          setError(
            (previous) =>
              previous ||
              (cause instanceof Error &&
              (book.source?.provider === 'google-drive' || cause.message.startsWith('Ingresá'))
                ? cause.message
                : 'No pudimos abrir el documento. Verificá tu acceso e intentá nuevamente.'),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
      if (task) void task.destroy();
    };
  }, [book.id, book.access, book.source?.provider, user?.uid, user?.emailVerified]);

  useEffect(() => {
    if (!document) return;

    let cancelled = false;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | null =
      null;

    async function renderPage() {
      try {
        const page = await document!.getPage(pageNumber);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const viewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(280, Math.min(window.innerWidth - 48, 1000));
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
          transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0],
        });

        await renderTask.promise;
      } catch (cause) {
        if (
          !cancelled &&
          !(cause instanceof Error && cause.name === 'RenderingCancelledException')
        ) {
          console.error('PDF page render error:', cause);
          setError((previous) => previous || 'No pudimos mostrar esta página.');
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
    <dialog
      ref={dialogRef}
      className="library-reader"
      aria-label={`Lector: ${book.title}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="library-reader__header">
        <h2>{book.title}</h2>
        <div className="library-reader__controls">
          <button
            type="button"
            aria-label="Página anterior"
            onClick={() => setPageNumber((n) => Math.max(1, n - 1))}
            disabled={!document || Boolean(error) || pageNumber <= 1}
          >
            ←
          </button>
          <span>{document ? `${pageNumber} / ${document.numPages}` : '—'}</span>
          <button
            type="button"
            aria-label="Página siguiente"
            onClick={() => setPageNumber((n) => Math.min(document?.numPages ?? n, n + 1))}
            disabled={!document || Boolean(error) || pageNumber >= document.numPages}
          >
            →
          </button>
          <button type="button" onClick={onClose} aria-label="Cerrar lector">
            Cerrar ✕
          </button>
        </div>
      </header>
      <div className="library-reader__content">
        {loading && <p role="status">Abriendo libro...</p>}
        {error && (
          <p className="library-reader__error" role="alert">
            {error}
          </p>
        )}
        {document &&
          !error &&
          (book.access !== 'members' || (user?.emailVerified && loadedUid === user.uid)) && (
            <canvas ref={canvasRef} className="library-reader__canvas" />
          )}
      </div>
    </dialog>
  );
}
