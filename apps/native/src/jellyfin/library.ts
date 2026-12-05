import { endServerSession, login as coreLogin, validateSession } from '@jellyfin-cinema/core/jellyfin/auth';
import {
    getContinueWatching,
    getFeaturedLibraryItems,
    getGenres,
    getMediaByGenre,
    getMovies,
    getRecentlyAdded,
    getSeries,
} from '@jellyfin-cinema/core/jellyfin/library';
import { resolvePlayTarget } from '@jellyfin-cinema/core/jellyfin/playTarget';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { selectGenres } from '@jellyfin-cinema/core/utils/genreSelection';

import { setActiveServer } from './client';
import type { SavedProfile, StoredSession } from './session';

/**
 * Capa de la app sobre los servicios compartidos (`@jellyfin-cinema/core`):
 * login, filas de Inicio y "qué reproducir" son los mismos que en la web.
 */

/** Lo que necesita una tarjeta de póster. */
export interface PosterItem {
    /** Clave única en la fila (los episodios de una misma serie comparten `media.id`). */
    key: string;
    title: string;
    subtitle?: string;
    posterUrl?: string;
    /** 0–1 si está a medias. */
    progress?: number;
    /** Elemento original, para resolver qué reproducir. */
    media: MediaItem;
}

export async function login(serverUrl: string, username: string, password: string): Promise<StoredSession> {
    // Los servicios del núcleo usan el servidor activo: el que se está probando.
    setActiveServer(serverUrl);

    const session = await coreLogin(username, password);

    return { serverUrl, ...session };
}

/**
 * Entra con un perfil guardado (V12.7f5): comprueba que su token sigue valiendo.
 * Lanza el error del SDK (401 si caducó o se revocó; de red si no responde).
 */
export async function resumeProfile(profile: SavedProfile): Promise<StoredSession> {
    if (!profile.accessToken) throw new Error('El perfil no tiene sesión guardada');

    setActiveServer(profile.serverUrl);
    await validateSession(profile.accessToken);

    return {
        serverUrl: profile.serverUrl,
        accessToken: profile.accessToken,
        userId: profile.userId,
        username: profile.username,
    };
}

/** Foto del perfil del usuario (si no tiene, la petición falla y se muestra su inicial). */
export function getUserImageUrl(serverUrl: string, userId: string): string {
    return `${serverUrl}/Users/${userId}/Images/Primary?height=160&quality=90`;
}

/** Invalida el token en el servidor. Best-effort: la sesión local se borra igual. */
export async function logout(session: StoredSession): Promise<void> {
    await endServerSession(session.accessToken);
}

export async function getHomeRows(session: StoredSession): Promise<{
    /**
     * Destacados del Hero: películas y series al azar con fondo, mezcladas
     * (como `useFeaturedItems` de la web). El móvil los muestra en carrusel; la
     * TV no los usa (su vista previa muestra el título enfocado, V12.7c).
     */
    featured: MediaItem[];
    continueWatching: PosterItem[];
    recentlyAdded: PosterItem[];
    /** Filas "Películas" y "Series" (móvil, V12.6d), como Inicio de la web. */
    movies: PosterItem[];
    series: PosterItem[];
}> {
    // Filas de Películas y Series: móvil (V12.6d) y TV (V12.7c).
    const [featuredMovies, featuredSeries, continueWatching, recentlyAdded, movies, series] = await Promise.all([
        // El Hero es un extra: si falla, Inicio carga igual sin él.
        getFeaturedLibraryItems('movie', session, FEATURED_PER_KIND).catch(() => [] as MediaItem[]),
        getFeaturedLibraryItems('series', session, FEATURED_PER_KIND).catch(() => [] as MediaItem[]),
        getContinueWatching(session),
        getRecentlyAdded(session),
        // Filas extra: si fallan, Inicio carga igual sin ellas.
        getMovies(session).catch(() => [] as MediaItem[]),
        getSeries(session).catch(() => [] as MediaItem[]),
    ]);

    return {
        featured: shuffle([...featuredMovies, ...featuredSeries]),
        continueWatching: continueWatching.map(toPosterItem),
        recentlyAdded: recentlyAdded.map(toPosterItem),
        movies: movies.map(toPosterItem),
        series: series.map(toPosterItem),
    };
}

export interface GenreRow {
    id: string;
    title: string;
    items: PosterItem[];
}

/** Como la web (`useGenreCarousels`): hasta 8 géneros, 20 títulos, mínimo 4. */
const GENRE_ROWS = 8;
const GENRE_ROW_ITEMS = 20;
const GENRE_ROW_MIN_ITEMS = 4;

/**
 * Filas por género de Inicio (V12.6d): géneros elegidos con `selectGenres`
 * de `core` (los preferidos primero, al azar). Un género que falla o tiene
 * pocos títulos simplemente no aparece.
 */
export async function getGenreRows(session: StoredSession): Promise<GenreRow[]> {
    const genres = selectGenres(await getGenres(session), GENRE_ROWS);

    const rows = await Promise.all(
        genres.map(async (genre): Promise<GenreRow | null> => {
            try {
                const page = await getMediaByGenre({ ...session, genreId: genre.id, limit: GENRE_ROW_ITEMS });

                return page.items.length >= GENRE_ROW_MIN_ITEMS
                    ? { id: genre.id, title: genre.name, items: page.items.map(toPosterItem) }
                    : null;
            } catch {
                return null;
            }
        })
    );

    return rows.filter((row): row is GenreRow => row !== null);
}

/** Títulos del salvapantallas de la TV por tipo (V12.7k). */
const SCREENSAVER_PER_KIND = 20;

/**
 * Imágenes del salvapantallas (V12.7k): películas y series al azar con fondo,
 * mezcladas. Si una de las dos consultas falla, se usa la otra.
 */
export async function getScreensaverItems(session: StoredSession): Promise<MediaItem[]> {
    const [movies, series] = await Promise.all([
        getFeaturedLibraryItems('movie', session, SCREENSAVER_PER_KIND).catch(() => [] as MediaItem[]),
        getFeaturedLibraryItems('series', session, SCREENSAVER_PER_KIND).catch(() => [] as MediaItem[]),
    ]);

    return shuffle([...movies, ...series].filter((item) => item.backdrop));
}

/** 4 + 4 = hasta 8 destacados, como el carrusel de la web. */
const FEATURED_PER_KIND = 4;

function shuffle<T>(items: T[]): T[] {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j] as T, result[i] as T];
    }

    return result;
}

/**
 * Id del elemento que hay que reproducir: película → ella misma; episodio →
 * ese episodio; serie → el episodio pendiente (misma lógica que la web).
 */
export async function getPlayableId(session: StoredSession, item: PosterItem): Promise<string | null> {
    const target = await resolvePlayTarget(item.media, session);

    return target?.itemId ?? null;
}

/** `MediaItem` de `core` → datos de la tarjeta (los episodios muestran serie y T:E). */
export function toPosterItem(item: MediaItem): PosterItem {
    const isEpisode = item.type === 'episode';

    return {
        key: item.episodeId ?? item.id,
        title: isEpisode ? (item.seriesName ?? item.title) : item.title,
        subtitle: isEpisode
            ? `T${item.seasonNumber ?? '?'}:E${item.episodeNumber ?? '?'} · ${item.title}`
            : item.year
              ? String(item.year)
              : undefined,
        posterUrl: item.poster,
        progress: item.progress !== undefined ? item.progress / 100 : undefined,
        media: item,
    };
}
