import { describe, expect, it } from 'vitest';
import type { MediaItem } from '../types/media';
import { applySeriesFavorites, getSeriesIdsWithUnknownFavorite } from './seriesFavorites';

function media(overrides: Partial<MediaItem>): MediaItem {
    return {
        id: 'id',
        type: 'movie',
        title: 'Título',
        image: '',
        ...overrides,
    };
}

const movie = media({ id: 'movie-1', type: 'movie', isFavorite: true });
const episodeA1 = media({ id: 'series-a', type: 'episode', episodeId: 'ep-a1' });
const episodeA2 = media({ id: 'series-a', type: 'episode', episodeId: 'ep-a2' });
const episodeB = media({ id: 'series-b', type: 'episode', episodeId: 'ep-b1' });

describe('getSeriesIdsWithUnknownFavorite', () => {
    it('devuelve cada serie una sola vez y solo de episodios', () => {
        expect(getSeriesIdsWithUnknownFavorite([movie, episodeA1, episodeA2, episodeB]))
            .toEqual(['series-a', 'series-b']);
    });

    it('omite episodios cuyo estado ya se conoce', () => {
        const known = media({ id: 'series-c', type: 'episode', isFavorite: false });

        expect(getSeriesIdsWithUnknownFavorite([known])).toEqual([]);
    });

    it('lista vacía sin episodios', () => {
        expect(getSeriesIdsWithUnknownFavorite([movie])).toEqual([]);
    });
});

describe('applySeriesFavorites', () => {
    it('copia el favorito de la serie a todos sus episodios', () => {
        const result = applySeriesFavorites(
            [movie, episodeA1, episodeA2, episodeB],
            new Map([['series-a', true], ['series-b', false]])
        );

        expect(result.map((item) => item.isFavorite)).toEqual([true, true, true, false]);
        expect(result[1]?.episodeId).toBe('ep-a1');
    });

    it('deja sin cambios lo que no está en el mapa y no muta la entrada', () => {
        const result = applySeriesFavorites([episodeA1, movie], new Map());

        expect(result[0]).toBe(episodeA1);
        expect(result[1]).toBe(movie);
        expect(episodeA1.isFavorite).toBeUndefined();
    });

    it('no sobrescribe películas con el mismo id', () => {
        const result = applySeriesFavorites([movie], new Map([['movie-1', false]]));

        expect(result[0]?.isFavorite).toBe(true);
    });
});
