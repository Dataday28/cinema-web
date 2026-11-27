import { describe, expect, it } from 'vitest';
import { selectGenres } from './genreSelection';

function genre(id: string, name: string) {
    return { id, name };
}

describe('selectGenres', () => {
    it('no repite géneros equivalentes en distintos idiomas', () => {
        const result = selectGenres([
            genre('1', 'Action'),
            genre('2', 'Acción'),
            genre('3', 'Comedy'),
            genre('4', 'Comedia'),
        ]);

        expect(result).toHaveLength(2);
    });

    it('pone primero los géneros preferidos', () => {
        const result = selectGenres([
            genre('w', 'Western'),
            genre('m', 'Musical'),
            genre('h', 'Horror'),
        ]);

        expect(result[0]?.id).toBe('h');
    });

    it('respeta el máximo y descarta entradas incompletas', () => {
        const genres = Array.from({ length: 20 }, (_, index) =>
            genre(String(index), `Género ${index}`)
        );

        expect(selectGenres(genres, 5)).toHaveLength(5);
        expect(selectGenres([genre('', 'Sin id'), genre('x', '')])).toEqual([]);
    });
});
