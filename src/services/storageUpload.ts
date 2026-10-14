import { httpsCallable } from './firebase/callable';
import { firebaseFunctions } from './firebase/functions';

const prepare = httpsCallable<{kind: 'avatar' | 'pdf'; size: number; mimeType: string; bookId?: string}, {uploadId: string; signedUrl: string}>(firebaseFunctions, 'createFileUpload');

/** Files go directly to a single authorized immutable object, with no server key. */
export async function uploadFile(
  file: Blob,
  kind: 'avatar' | 'pdf',
  onProgress: (percent: number) => void = () => {},
  bookId?: string,
) {
  const {data} = await prepare({kind, size: file.size, mimeType: file.type, ...(bookId ? {bookId} : {})});
  const url = new URL(data.signedUrl);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) || !url.pathname.startsWith('/storage/v1/object/upload/sign/')) throw new Error('Invalid upload authorization');
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url.href);
    xhr.timeout = 120000;
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
    xhr.onerror = xhr.ontimeout = () => reject(new Error('No pudimos subir el archivo. Intentá nuevamente.'));
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('El servicio no pudo guardar el archivo.'));
    xhr.send(file);
  });
  return data.uploadId;
}
