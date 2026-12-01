import { endServerSession, login as coreLogin } from '@jellyfin-cinema/core/jellyfin/auth';
import {
    getContinueWatching,
    getFeaturedLibraryItems,
    getRecentlyAdded,
} from '@jellyfin-cinema/core/jellyfin/library';
import { resolvePlayTarget } from '@jellyfin-cinema/core/jellyfin/playTarget';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

import { setActiveServer } from './client';
import type { StoredSession } from './session';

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

/** Invalida el token en el servidor. Best-effort: la sesión local se borra igual. */
export async function logout(session: StoredSession): Promise<void> {
    await endServerSession(session.accessToken);
}

export async function getHomeRows(session: StoredSession): Promise<{
    /** Destacado del Hero: una película al azar con fondo (como el Hero de la web). */
    hero: PosterItem | null;
    continueWatching: PosterItem[];
    recentlyAdded: PosterItem[];
}> {
    const [featured, continueWatching, recentlyAdded] = await Promise.all([
        // El Hero es un extra: si falla, Inicio carga igual sin él.
        getFeaturedLibraryItems('movie', session, 1).catch(() => [] as MediaItem[]),
        getContinueWatching(session),
        getRecentlyAdded(session),
    ]);

    return {
        hero: featured[0] ? toPosterItem(featured[0]) : null,
        continueWatching: continueWatching.map(toPosterItem),
        recentlyAdded: recentlyAdded.map(toPosterItem),
    };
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
