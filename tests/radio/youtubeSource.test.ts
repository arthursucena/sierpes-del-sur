import { describe, expect, it } from 'vitest';
import { parseYouTubeSource, youtubeEmbedUrl } from '../../src/features/radio/utils/youtubeSource';
describe('YouTube radio sources', () => {
  it.each([
    'https://youtu.be/M7lc1UVf-VE',
    'https://www.youtube.com/watch?v=M7lc1UVf-VE',
    'https://music.youtube.com/watch?v=M7lc1UVf-VE',
    'https://youtube.com/shorts/M7lc1UVf-VE',
  ])('accepts supported official URLs: %s', (url) => {
    expect(parseYouTubeSource(url)).toEqual({ kind: 'video', id: 'M7lc1UVf-VE' });
  });
  it.each([
    'javascript:alert(1)',
    'https://youtube.com.evil.test/watch?v=M7lc1UVf-VE',
    'https://evil.test/youtube.com/watch?v=M7lc1UVf-VE',
    'http://youtu.be/M7lc1UVf-VE',
    'https://user:pass@youtube.com/watch?v=M7lc1UVf-VE',
    'https://youtu.be/not-a-valid-id',
    'https://youtube.com/redirect?v=M7lc1UVf-VE',
  ])('rejects untrusted or malformed sources: %s', (url) => {
    expect(parseYouTubeSource(url)).toBeNull();
  });
  it('embeds playlists and adds the required video-loop playlist parameter without autoplay', () => {
    const source = parseYouTubeSource('https://youtube.com/playlist?list=PL1234567890abcdefgh');
    expect(source?.kind).toBe('playlist');
    const url = new URL(youtubeEmbedUrl({ kind: 'video', id: 'M7lc1UVf-VE' }, true));
    expect(url.hostname).toBe('www.youtube-nocookie.com');
    expect(url.searchParams.get('playlist')).toBe('M7lc1UVf-VE');
    expect(url.searchParams.has('autoplay')).toBe(false);
  });
});
