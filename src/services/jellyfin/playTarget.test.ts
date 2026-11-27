import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Episode, MediaItem, Season } from '../../types/media';

/*
 * Se simulan el cliente y las llamadas a Jellyfin: aquí solo se prueba la
 * decisión de QUÉ reproducir.
 */
const getNextUp = vi.fn();

vi.mock('./client', () => ({
    createJellyfinApi: () => ({}),
    getJellyfinUrl: () => 'http://servidor',
}));

vi.mock('@jellyfin/sdk/lib/utils/api/show-api', () => ({
    getShowApi: () => ({ getNextUp }),
}));

vi.mock('./series', () => ({
    getSeasons: vi.fn(),
    getEpisodes: vi.fn(),
}));

const { getEpisodes, getSeasons } = await import('./series');
const { getPlayLabel, resolvePlayTarget } = await import('./playTarget');

const auth = { accessToken: 'token', userId: 'usuario' };

function item(overrides: Partial<MediaItem>): MediaItem {
    return {
        id: 'serie-1',
        type: 'series',
        title: 'Título',
        image: '',
        ...overrides,
    };
}

function season(id: string, seasonNumber: number): Season {
    return { id, seriesId: 'serie-1', seasonNumber, title: `T${seasonNumber}` };
}

function episode(id: string, seasonNumber: number, episodeNumber: number, watched = false): Episode {
    return {
        id,
        seriesId: 'serie-1',
        seasonId: `s${seasonNumber}`,
        seasonNumber,
        episodeNumber,
        title: id,
        watched,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getNextUp.mockResolvedValue({ data: { Items: [] } });
});

describe('resolvePlayTarget', () => {
    it('película → su propio id, sin consultar al servidor', async () => {
        const target = await resolvePlayTarget(
            item({ id: 'peli', type: 'movie', progress: 40 }),
            auth
        );

        expect(target).toEqual({ itemId: 'peli', progress: 40 });
        expect(getNextUp).not.toHaveBeenCalled();
    });

    it('episodio de "Continuar viendo" → el episodio real, no la serie', async () => {
        const target = await resolvePlayTarget(
            item({ type: 'episode', episodeId: 'ep-7', seasonNumber: 2, episodeNumber: 3 }),
            auth
        );

        expect(target?.itemId).toBe('ep-7');
        expect(target?.seasonNumber).toBe(2);
    });

    it('serie con NextUp → ese episodio, con progreso calculado', async () => {
        getNextUp.mockResolvedValue({
            data: {
                Items: [{
                    Id: 'ep-next',
                    ParentIndexNumber: 1,
                    IndexNumber: 4,
                    RunTimeTicks: 1000,
                    UserData: { PlaybackPositionTicks: 250 },
                }],
            },
        });

        const target = await resolvePlayTarget(item({}), auth);

        expect(target).toEqual({
            itemId: 'ep-next',
            seasonNumber: 1,
            episodeNumber: 4,
            progress: 25,
        });
    });

    it('sin NextUp → primer episodio no visto, dejando los especiales al final', async () => {
        vi.mocked(getSeasons).mockResolvedValue([season('s0', 0), season('s1', 1), season('s2', 2)]);
        vi.mocked(getEpisodes).mockImplementation(async (_series, seasonId) => ({
            s0: [episode('especial', 0, 1)],
            s1: [episode('t1e1', 1, 1, true), episode('t1e2', 1, 2, true)],
            s2: [episode('t2e1', 2, 1), episode('t2e2', 2, 2)],
        })[seasonId] ?? []);

        const target = await resolvePlayTarget(item({}), auth);

        expect(target?.itemId).toBe('t2e1');
    });

    it('todo visto → primer episodio de la serie', async () => {
        vi.mocked(getSeasons).mockResolvedValue([season('s1', 1)]);
        vi.mocked(getEpisodes).mockResolvedValue([
            episode('t1e1', 1, 1, true),
            episode('t1e2', 1, 2, true),
        ]);

        const target = await resolvePlayTarget(item({}), auth);

        expect(target?.itemId).toBe('t1e1');
    });

    it('serie sin episodios → null', async () => {
        vi.mocked(getSeasons).mockResolvedValue([season('s1', 1)]);
        vi.mocked(getEpisodes).mockResolvedValue([]);

        expect(await resolvePlayTarget(item({}), auth)).toBeNull();
    });
});

describe('getPlayLabel', () => {
    it.each([
        [null, 'Reproducir'],
        [{ itemId: 'x' }, 'Reproducir'],
        [{ itemId: 'x', progress: 30 }, 'Continuar'],
        [{ itemId: 'x', seasonNumber: 1, episodeNumber: 3 }, 'Reproducir T1:E3'],
        [{ itemId: 'x', seasonNumber: 2, episodeNumber: 5, progress: 10 }, 'Continuar T2:E5'],
    ])('%o → %s', (target, label) => {
        expect(getPlayLabel(target)).toBe(label);
    });
});
