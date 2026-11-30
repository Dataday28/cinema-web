import {
    getShowApi,
} from '@jellyfin/sdk/lib/utils/api/show-api';

import type {
    MediaItem,
} from '../../types/media';

import {
    createJellyfinApi,
} from './client';

import {
    getEpisodes,
    getSeasons,
} from './series';

interface PlayTargetRequest {
    accessToken: string;
    userId: string;
}

/**
 * Elemento concreto que se puede enviar al reproductor.
 * Para series siempre es un episodio.
 */
export interface PlayTarget {
    itemId: string;
    seasonNumber?: number;
    episodeNumber?: number;
    /** Porcentaje 0-100 ya visto, si lo hay. */
    progress?: number;
}

/**
 * Siguiente episodio según Jellyfin (incluye el que está a medias).
 * Si la serie no tiene NextUp (sin empezar o ya vista completa), devuelve
 * el primer episodio no visto, o el primero de la serie.
 */
async function resolveSeriesTarget(
    seriesId: string,
    auth: PlayTargetRequest
): Promise<PlayTarget | null> {

    const api =
        createJellyfinApi(auth.accessToken);

    const response =
        await getShowApi(api).getNextUp({
            userId: auth.userId,
            seriesId,
            limit: 1,
            enableResumable: true,
            enableUserData: true,
            enableImages: false,
        });

    const nextUp =
        response.data.Items?.[0];

    if (nextUp?.Id) {
        const position = nextUp.UserData?.PlaybackPositionTicks;
        const runtime = nextUp.RunTimeTicks;

        return {
            itemId: nextUp.Id,
            seasonNumber: nextUp.ParentIndexNumber ?? undefined,
            episodeNumber: nextUp.IndexNumber ?? undefined,
            progress: position && runtime
                ? Math.min(100, Math.round((position / runtime) * 100))
                : undefined,
        };
    }

    const seasons =
        await getSeasons(seriesId, auth);

    // Los especiales suelen ser la temporada 0: dejarlos al final.
    const orderedSeasons = [
        ...seasons.filter((season) => season.seasonNumber > 0),
        ...seasons.filter((season) => season.seasonNumber <= 0),
    ];

    let firstEpisode: PlayTarget | null = null;

    for (const season of orderedSeasons) {
        const episodes =
            await getEpisodes(seriesId, season.id, auth);

        const first = episodes[0];

        if (!first) {
            continue;
        }

        const toTarget = (episode: typeof episodes[number]): PlayTarget => ({
            itemId: episode.id,
            seasonNumber: episode.seasonNumber,
            episodeNumber: episode.episodeNumber,
            progress: episode.progress,
        });

        firstEpisode ??= toTarget(first);

        const unwatched =
            episodes.find((episode) => !episode.watched);

        if (unwatched) {
            return toTarget(unwatched);
        }
    }

    return firstEpisode;
}

/**
 * Traduce cualquier MediaItem (película, serie o episodio) al elemento
 * que realmente se debe reproducir.
 */
export async function resolvePlayTarget(
    item: MediaItem,
    auth: PlayTargetRequest
): Promise<PlayTarget | null> {

    if (item.type === 'movie') {
        return {
            itemId: item.id,
            progress: item.progress,
        };
    }

    if (item.type === 'episode' && item.episodeId) {
        return {
            itemId: item.episodeId,
            seasonNumber: item.seasonNumber,
            episodeNumber: item.episodeNumber,
            progress: item.progress,
        };
    }

    // Serie, o episodio sin id propio: en ambos casos `id` es el de la serie.
    return resolveSeriesTarget(item.id, auth);
}

/**
 * Texto del botón principal: "Reproducir", "Continuar", "Reproducir T1:E3"…
 */
export function getPlayLabel(
    target: PlayTarget | null | undefined
): string {

    const isResume =
        (target?.progress ?? 0) > 0;

    const verb =
        isResume ? 'Continuar' : 'Reproducir';

    if (
        target?.seasonNumber !== undefined &&
        target.episodeNumber !== undefined
    ) {
        return `${verb} T${target.seasonNumber}:E${target.episodeNumber}`;
    }

    return verb;
}
