import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

import { createJellyfinApi } from './client';

/**
 * Tráileres de un elemento de Jellyfin. Compartido por la web (Hero, detalles,
 * vistas previas) y la app nativa (V12.6c); antes estaba en
 * `apps/web/src/services/jellyfin/traileres.ts`.
 *
 * - `local` (V12.7d3): archivo de tráiler en la carpeta del título, que
 *   Jellyfin reconoce como elemento propio; `id` es el de ese elemento y se
 *   reproduce como cualquier vídeo del servidor (cada app con su autenticación).
 * - `youtube`: tráiler remoto de los metadatos; `id` es el del vídeo.
 *
 * Se prefieren los locales (ver `sortTrailers`): no dependen de YouTube y pesan
 * menos que su reproductor web, sobre todo en la TV.
 */
export type TrailerInfo =
    | {
          id: string;
          name: string;
          provider: 'local';
      }
    | {
          id: string;
          name: string;
          provider: 'youtube';
          embedUrl: string;
      };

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

        const libraryApi = getLibraryApi(api);

        // Los locales van aparte; si esa petición falla, quedan los de YouTube.
        const [response, localTrailers] = await Promise.all([
            libraryApi.getItem({ itemId, userId }),
            libraryApi
                .getLocalTrailers({ itemId, userId })
                .then((result) => result.data)
                .catch(() => []),
        ]);

        const remoteTrailers = response.data.RemoteTrailers ?? [];

        const trailers: TrailerInfo[] = [];
        const seen = new Set<string>();

        for (const local of localTrailers) {
            if (!local.Id || seen.has(local.Id)) continue;

            seen.add(local.Id);
            trailers.push({ id: local.Id, name: local.Name ?? 'Tráiler', provider: 'local' });
        }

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
