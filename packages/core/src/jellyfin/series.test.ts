import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * getNextEpisode decide qué episodio va después del actual (tarjeta
 * "Siguiente episodio" y avance automático). Se simula la respuesta de
 * Jellyfin: la lista empieza en el episodio actual (startItemId).
 */
const getEpisodesApi = vi.fn();

vi.mock('./client', () => ({
    createJellyfinApi: () => ({}),
    getJellyfinUrl: () => 'http://servidor',
}));

vi.mock('@jellyfin/sdk/lib/utils/api/show-api', () => ({
    getShowApi: () => ({ getEpisodes: getEpisodesApi }),
}));

const { getNextEpisode } = await import('./series');

const auth = { accessToken: 'token', userId: 'usuario' };

function dto(id: string, season: number, episode: number) {
    return {
        Id: id,
        SeasonId: `s${season}`,
        ParentIndexNumber: season,
        IndexNumber: episode,
        Name: `Episodio ${id}`,
    };
}

function respondWith(items: ReturnType<typeof dto>[]) {
    getEpisodesApi.mockResolvedValue({ data: { Items: items } });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('getNextEpisode', () => {
    it('devuelve el siguiente de la misma temporada', async () => {
        respondWith([dto('t1e1', 1, 1), dto('t1e2', 1, 2)]);

        const next = await getNextEpisode('serie', 't1e1', auth);

        expect(next?.id).toBe('t1e2');
        expect(next?.seasonNumber).toBe(1);
        expect(next?.episodeNumber).toBe(2);
    });

    it('cruza a la temporada siguiente', async () => {
        respondWith([dto('t1e10', 1, 10), dto('t2e1', 2, 1)]);

        expect((await getNextEpisode('serie', 't1e10', auth))?.id).toBe('t2e1');
    });

    it('salta los especiales (temporada 0) si el actual no es especial', async () => {
        respondWith([dto('t1e10', 1, 10), dto('especial', 0, 1), dto('t2e1', 2, 1)]);

        expect((await getNextEpisode('serie', 't1e10', auth))?.id).toBe('t2e1');
    });

    it('si el actual es especial, el siguiente especial sí cuenta', async () => {
        respondWith([dto('esp1', 0, 1), dto('esp2', 0, 2)]);

        expect((await getNextEpisode('serie', 'esp1', auth))?.id).toBe('esp2');
    });

    it('último episodio → null', async () => {
        respondWith([dto('final', 3, 8)]);

        expect(await getNextEpisode('serie', 'final', auth)).toBeNull();
    });

    it('el actual no aparece en la respuesta → null (no adivinar)', async () => {
        respondWith([dto('otro', 1, 1), dto('otro2', 1, 2)]);

        expect(await getNextEpisode('serie', 'desconocido', auth)).toBeNull();
    });

    it('pide a Jellyfin la lista empezando en el episodio actual', async () => {
        respondWith([]);

        await getNextEpisode('serie-9', 'ep-3', auth);

        expect(getEpisodesApi).toHaveBeenCalledWith(
            expect.objectContaining({ seriesId: 'serie-9', startItemId: 'ep-3' })
        );
    });
});
