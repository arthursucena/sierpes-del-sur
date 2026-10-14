import { avatarUploadsAvailable } from '../services/memberCapabilities';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { getMemberAvatar, uploadMyAvatar } from '../services/memberAvatarService';

const MAX_BYTES = 5 * 1024 * 1024;
const MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No pudimos leer la imagen.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string' || !result.includes(',')) {
        reject(new Error('No pudimos leer la imagen.'));
        return;
      }
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.readAsDataURL(file);
  });
}

export function MemberAvatarEditor({ memberId, initial }: { memberId: string; initial: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [selected, setSelected] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(avatarUploadsAvailable);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!avatarUploadsAvailable) return;
    let active = true;
    void getMemberAvatar(memberId)
      .then((result) => {
        if (!active) return;
        setAvatar(result ? `data:image/webp;base64,${result.base64}` : null);
        setVersion(result?.version ?? null);
      })
      .catch(() => {
        if (active) setError('No pudimos cargar tu foto. Intentá actualizar la página.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [memberId]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function clearSelection() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreview(null);
    setSelected(null);
  }

  function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy || loading) return;
    setMessage(null);
    if (!MIME_TYPES.has(file.type) || file.size === 0 || file.size > MAX_BYTES) {
      setError('Elegí una imagen JPG, PNG o WebP de hasta 5 MB.');
      return;
    }
    setError(null);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreview(url);
    setSelected(file);
  }

  async function onSave() {
    if (!selected || busy || loading) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const base64 = await readBase64(selected);
      const uploadedVersion = await uploadMyAvatar(base64, selected.type, version);
      const current = await getMemberAvatar(memberId);
      if (!current || current.version !== uploadedVersion)
        throw new Error('Avatar not available after upload');
      setAvatar(`data:image/webp;base64,${current.base64}`);
      setVersion(current.version);
      clearSelection();
      setMessage('Foto actualizada.');
    } catch (cause) {
      const code =
        typeof cause === 'object' && cause !== null && 'code' in cause ? String(cause.code) : '';
      if (code.includes('aborted')) {
        setError('Tu foto cambió en otra sesión. Actualizá la página antes de volver a intentar.');
      } else {
        setError('No pudimos guardar la foto. Intentá nuevamente.');
      }
    } finally {
      setBusy(false);
    }
  }

  const displayed = preview ?? avatar;
  return (
    <div className="member-avatar-editor">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="member-avatar-editor__input"
        aria-label="Seleccionar foto de perfil"
        onChange={onChoose}
        disabled={!avatarUploadsAvailable || busy || loading}
      />
      <button
        type="button"
        className="member-home__avatar member-avatar-editor__button"
        aria-label="Cambiar foto de perfil"
        title={
          avatarUploadsAvailable
            ? 'Cambiar foto de perfil'
            : 'Foto de perfil no disponible en esta versión'
        }
        disabled={!avatarUploadsAvailable || busy || loading}
        onClick={() => inputRef.current?.click()}
      >
        {displayed ? (
          <img src={displayed} alt="" className="member-avatar-editor__image" />
        ) : (
          initial
        )}
      </button>
      {selected ? (
        <div className="member-avatar-editor__actions">
          <button type="button" disabled={busy} onClick={() => void onSave()}>
            {busy ? 'Guardando...' : 'Guardar foto'}
          </button>
          <button type="button" disabled={busy} onClick={clearSelection}>
            Cancelar
          </button>
        </div>
      ) : null}
      {loading ? <span role="status">Cargando foto...</span> : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </div>
  );
}
