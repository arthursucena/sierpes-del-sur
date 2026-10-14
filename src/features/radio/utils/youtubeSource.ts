export type YouTubeSource = { kind: 'video' | 'playlist'; id: string };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID = /^(?:PL|UU|RD|OLAK5uy_)[A-Za-z0-9_-]{8,100}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
]);

/** Accept YouTube URLs only; never pass user input directly to an iframe. */
export function parseYouTubeSource(input: string): YouTubeSource | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    let videoId: string | null = null;
    if (url.hostname === 'youtu.be') videoId = url.pathname.slice(1);
    else if (YOUTUBE_HOSTS.has(url.hostname)) {
      if (url.pathname === '/watch') videoId = url.searchParams.get('v');
      else if (/^\/(embed|shorts|live)\//.test(url.pathname)) videoId = url.pathname.split('/')[2];
      else if (url.pathname !== '/playlist') return null;
      const list = url.searchParams.get('list');
      if (list && PLAYLIST_ID.test(list)) return { kind: 'playlist', id: list };
    } else return null;
    return videoId && VIDEO_ID.test(videoId) ? { kind: 'video', id: videoId } : null;
  } catch {
    return null;
  }
}

export function youtubeEmbedUrl(source: YouTubeSource, loop: boolean): string {
  const url = new URL(
    source.kind === 'video'
      ? `https://www.youtube-nocookie.com/embed/${source.id}`
      : 'https://www.youtube-nocookie.com/embed/videoseries',
  );
  url.searchParams.set('playsinline', '1');
  url.searchParams.set('hl', 'es');
  if (source.kind === 'playlist') url.searchParams.set('list', source.id);
  if (loop) {
    url.searchParams.set('loop', '1');
    if (source.kind === 'video') url.searchParams.set('playlist', source.id);
  }
  return url.toString();
}
