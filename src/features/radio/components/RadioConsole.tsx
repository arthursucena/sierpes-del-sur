import { useId, useRef, useState, type FormEvent } from 'react';
import { parseYouTubeSource, youtubeEmbedUrl, type YouTubeSource } from '../utils/youtubeSource';
import '../../../styles/radio.css';

type Track = { title: string; url: string; mood: string };
const moods = ['Exploración', 'Combate', 'Taberna', 'Misterio', 'Descanso'] as const;

function readTracks(key: string): Track[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (item): item is Track =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.title === 'string' &&
          item.title.length <= 80 &&
          typeof item.mood === 'string' &&
          typeof item.url === 'string' &&
          parseYouTubeSource(item.url) !== null,
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}

/** Mount once in AppLayout so route changes do not remount the player. */
export function RadioConsole({
  memberKey,
  showLauncher = true,
  compactLauncher = false,
}: {
  memberKey: string;
  showLauncher?: boolean;
  compactLauncher?: boolean;
}) {
  const storageKey = `sierpes.radio.v1.${memberKey}`;
  const panelId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const [tracks, setTracks] = useState(() => readTracks(storageKey));
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [mood, setMood] = useState<string>(moods[0]);
  const [filter, setFilter] = useState('Todas');
  const [source, setSource] = useState<YouTubeSource | null>(null);
  const [currentTitle, setCurrentTitle] = useState('');
  const [loop, setLoop] = useState(false);
  const [playbackLoop, setPlaybackLoop] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);

  function storeTracks(next: Track[]) {
    setTracks(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  function loadTrack(track: Track) {
    const parsed = parseYouTubeSource(track.url);
    if (!parsed) return;
    setPlaybackLoop(loop);
    setSource(parsed);
    setCurrentTitle(track.title);
    setError(null);
    setOpen(true);
  }

  function saveTrack(event: FormEvent) {
    event.preventDefault();
    if (!parseYouTubeSource(url)) {
      setError('Pegá un enlace HTTPS de un video o una playlist de YouTube.');
      return;
    }
    if (tracks.length >= 30) {
      setError('Tu biblioteca admite 30 pistas. Quitá una para agregar otra.');
      return;
    }
    const track = { title: title.trim(), url: url.trim(), mood };
    if (!track.title) {
      setError('Dale un nombre a la pista.');
      return;
    }
    if (tracks.some((item) => item.url === track.url)) {
      setError('Ese enlace ya está en tu biblioteca.');
      return;
    }
    storeTracks([...tracks, track]);
    loadTrack(track);
    setTitle('');
    setUrl('');
  }

  function minimize() {
    setOpen(false);
    if (showLauncher) launcherRef.current?.focus();
    else document.getElementById('site-content')?.focus();
  }

  if (!showLauncher && !open && !source) return null;

  return (
    <aside
      className={
        compactLauncher && !open ? 'radio-station radio-station--compact' : 'radio-station'
      }
      aria-label="Radio de mesa"
    >
      <button
        ref={launcherRef}
        className="radio-launcher"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? minimize() : setOpen(true))}
      >
        <span className="radio-signal" aria-hidden="true" /> Radio de mesa
        <span>{open ? 'Minimizar' : source ? 'Volver al player' : 'Abrir'}</span>
      </button>
      <section
        hidden={!open}
        id={panelId}
        className="radio-console"
        aria-labelledby={`${panelId}-title`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') minimize();
        }}
      >
        <header>
          <div>
            <p className="eyebrow">SIERPES / FRECUENCIA DE MESA</p>
            <h2 id={`${panelId}-title`}>La banda sonora.</h2>
          </div>
          <button
            type="button"
            onClick={minimize}
            aria-label="Minimizar radio sin detener reproducción"
          >
            −
          </button>
        </header>
        {source ? (
          <div className="radio-player">
            <iframe
              src={youtubeEmbedUrl(source, playbackLoop)}
              title={`YouTube: ${currentTitle}`}
              allow="encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <p>{currentTitle}</p>
            <a
              href={
                source.kind === 'video'
                  ? `https://www.youtube.com/watch?v=${source.id}`
                  : `https://www.youtube.com/playlist?list=${source.id}`
              }
              target="_blank"
              rel="noreferrer"
            >
              Abrir en YouTube
            </a>
          </div>
        ) : (
          <div className="radio-empty">
            <span aria-hidden="true">FM</span>
            <p>Elegí el ambiente de tu próxima partida.</p>
            <small>Agregá un video o una playlist y reproducilo en el player de YouTube.</small>
          </div>
        )}
        <label className="radio-loop">
          <input
            type="checkbox"
            checked={loop}
            onChange={(event) => setLoop(event.target.checked)}
          />{' '}
          Repetir al cargar una pista o playlist
        </label>
        <p className="radio-note">
          La música continúa al minimizar la radio o cambiar de sección. Abrí el player para pausar
          el video. Algunos videos solo se pueden ver en YouTube.
        </p>
        <details className="radio-track-editor" open={!source}>
          <summary>Agregar una pista o playlist</summary>
          <form onSubmit={saveTrack} className="radio-form">
            <label>
              Nombre de la pista
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                placeholder="Lluvia en la ciudad"
                required
              />
            </label>
            <label>
              Enlace de YouTube
              <input
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                required
              />
            </label>
            <label>
              Ambiente
              <select value={mood} onChange={(event) => setMood(event.target.value)}>
                {moods.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <button type="submit">Guardar y cargar</button>
          </form>
        </details>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {storageError && (
          <p role="alert">
            No pudimos guardar tu biblioteca en este navegador. Las pistas actuales siguen
            disponibles hasta que cierres la página.
          </p>
        )}
        <div className="radio-library">
          <label>
            Tu biblioteca
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              {['Todas', ...moods].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <ul>
            {tracks
              .filter((track) => filter === 'Todas' || track.mood === filter)
              .map((track) => (
                <li key={track.url}>
                  <button type="button" onClick={() => loadTrack(track)}>
                    <strong>{track.title}</strong>
                    <span>{track.mood}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ${track.title}`}
                    onClick={() => storeTracks(tracks.filter((item) => item.url !== track.url))}
                  >
                    Quitar
                  </button>
                </li>
              ))}
          </ul>
          {tracks.length === 0 && <p>Todavía no guardaste pistas.</p>}
          <small>
            Biblioteca guardada en este navegador, para tu cuenta. No se sincroniza con otros
            dispositivos.
          </small>
        </div>
      </section>
    </aside>
  );
}
