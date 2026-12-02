import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

import { createJellyfinApi } from './client';

/**
 * Tráileres remotos (YouTube) de un elemento de Jellyfin. Compartido por la
 * web (Hero, detalles, vistas previas) y la app nativa (V12.6c); antes estaba
 * en `apps/web/src/services/jellyfin/traileres.ts`.
 */
export interface TrailerInfo {
    id: string;
    name: string;
    provider: 'youtube';
    embedUrl: string;
}

interface TrailerCacheEntry {
    trailers: TrailerInfo[];
    expiresAt: number;
}

const CACHE_TTL = 30 * 60 * 1000;

const trailerCache = new Map<string, TrailerCacheEntry>();

const pendingRequests = new Map<string, Promise<TrailerInfo[]>>();

interface GetTrailerRequest {
    itemId: string;
    userId: string;
    accessToken: string;
}

const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Id de vídeo de una URL de YouTube (watch, embed, shorts, live o youtu.be),
 * o `null` si no es de YouTube o el id no es válido. Sin `URL`/`URLSearchParams`
 * para que funcione igual en el navegador y en React Native.
 */
export function getYouTubeVideoId(url: string): string | null {
    const match = /^https?:\/\/([^/?#]+)([^?#]*)(\?[^#]*)?/i.exec(url.trim());

    if (!match) return null;

    const host = (match[1] ?? '').toLowerCase();
    const path = match[2] ?? '';
    const query = match[3] ?? '';

    let id: string | null = null;

    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
        if (path === '/watch') {
            const param = /[?&]v=([^&]*)/.exec(query);

            id = param?.[1] ? safeDecode(param[1]) : null;
        } else {
            id = /^\/(?:embed|shorts|live)\/([^/]+)/.exec(path)?.[1] ?? null;
        }
    } else if (host === 'youtu.be' || host === 'www.youtu.be') {
        id = path.slice(1).split('/')[0] ?? null;
    }

    return id && VIDEO_ID.test(id) ? id : null;
}

function safeDecode(value: string): string | null {
    try {
        return decodeURIComponent(value.replace(/\+/g, ' '));
    } catch {
        return null;
    }
}

export async function getMediaTrailers({ itemId, userId, accessToken }: GetTrailerRequest): Promise<TrailerInfo[]> {
    const cacheKey = `${accessToken}:${userId}:${itemId}`;
    const now = Date.now();

    const cached = trailerCache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
        return cached.trailers;
    }

    trailerCache.delete(cacheKey);

    const pending = pendingRequests.get(cacheKey);

    if (pending) {
        return pending;
    }

    const request = (async (): Promise<TrailerInfo[]> => {
        const api = createJellyfinApi(accessToken);

        const response = await getLibraryApi(api).getItem({
            itemId,
            userId,
        });

        const remoteTrailers = response.data.RemoteTrailers ?? [];

        const trailers: TrailerInfo[] = [];
        const seen = new Set<string>();

        for (const trailer of remoteTrailers) {
            if (!trailer.Url) continue;

            const videoId = getYouTubeVideoId(trailer.Url);

            if (!videoId || seen.has(videoId)) {
                continue;
            }

            seen.add(videoId);

            trailers.push({
                id: videoId,
                name: trailer.Name ?? 'Tráiler',
                provider: 'youtube',
                embedUrl:
                    `https://www.youtube-nocookie.com/embed/${videoId}` +
                    '?autoplay=1&mute=1&controls=0&playsinline=1&rel=0&enablejsapi=1',
            });
        }

        trailerCache.set(cacheKey, {
            trailers,
            expiresAt: Date.now() + CACHE_TTL,
        });

        return trailers;
    })();

    pendingRequests.set(cacheKey, request);

    try {
        return await request;
    } finally {
        pendingRequests.delete(cacheKey);
    }
}
