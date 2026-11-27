import { describe, expect, it } from 'vitest';
import type { TrailerInfo } from '../services/jellyfin/traileres';
import { sortTrailers } from './trailerSelector';

function trailer(id: string, name: string): TrailerInfo {
    return {
        id,
        name,
        provider: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${id}`,
    };
}

describe('sortTrailers', () => {
    it('en español prioriza doblado/latino sobre subtitulado y teasers', () => {
        const sorted = sortTrailers([
            trailer('teaser', 'Teaser'),
            trailer('sub', 'Tráiler subtitulado'),
            trailer('latino', 'Tráiler oficial latino'),
        ], 'es');

        expect(sorted.map((item) => item.id)).toEqual(['latino', 'sub', 'teaser']);
    });

    it('en inglés prioriza la versión original', () => {
        const sorted = sortTrailers([
            trailer('es', 'Trailer doblado español'),
            trailer('en', 'Trailer original version'),
        ], 'en');

        expect(sorted[0]?.id).toBe('en');
    });

    it('sin nombres útiles conserva el orden original', () => {
        const input = [trailer('a', ''), trailer('b', ''), trailer('c', '')];

        expect(sortTrailers(input, 'auto').map((item) => item.id)).toEqual(['a', 'b', 'c']);
    });

    it('no modifica la lista original', () => {
        const input = [trailer('teaser', 'Teaser'), trailer('t', 'Trailer')];
        const copy = [...input];

        sortTrailers(input, 'es');

        expect(input).toEqual(copy);
    });
});
