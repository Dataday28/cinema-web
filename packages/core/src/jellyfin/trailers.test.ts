import { describe, expect, it } from 'vitest';

import { getYouTubeVideoId } from './trailers';

describe('getYouTubeVideoId', () => {
    it('reconoce watch, embed, shorts, live y youtu.be', () => {
        expect(getYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=10')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('http://m.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?si=abc')).toBe('dQw4w9WgXcQ');
        expect(getYouTubeVideoId('HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    });

    it('rechaza otros dominios e ids no válidos', () => {
        expect(getYouTubeVideoId('https://evil.example/watch?v=dQw4w9WgXcQ')).toBeNull();
        expect(getYouTubeVideoId('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ')).toBeNull();
        expect(getYouTubeVideoId('https://www.youtube.com/watch?v=short')).toBeNull();
        expect(getYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ%22')).toBeNull();
        expect(getYouTubeVideoId('https://www.youtube.com/watch')).toBeNull();
        expect(getYouTubeVideoId('no es una url')).toBeNull();
        expect(getYouTubeVideoId('')).toBeNull();
    });
});
