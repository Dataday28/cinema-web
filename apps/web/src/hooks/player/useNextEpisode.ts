import { useEffect, useState } from 'react';
import { getNextEpisode } from '@jellyfin-cinema/core/jellyfin/series';
import type { JellyfinSession } from '@jellyfin-cinema/core/jellyfin/auth';
import type { Episode } from '@jellyfin-cinema/core/types/media';
import type { PlaybackSession } from '@jellyfin-cinema/core/types/playback';

interface ResolvedNextEpisode {
    key: string;
    episode: Episode | null;
}

/**
 * Siguiente episodio del que se está reproduciendo (null para películas,
 * último episodio, mientras carga o si falla: no es crítico).
 */
export function useNextEpisode(
    playback: PlaybackSession | null,
    session: JellyfinSession | null
): Episode | null {

    const [resolved, setResolved] =
        useState<ResolvedNextEpisode | null>(null);

    const itemId = playback?.itemId;
    const seriesId = playback?.seriesId;
    const key = `${seriesId}|${itemId}`;

    useEffect(() => {
        if (!itemId || !seriesId || !session) {
            return;
        }

        let cancelled = false;

        getNextEpisode(seriesId, itemId, session)
            .then((episode) => {
                if (!cancelled) setResolved({ key, episode });
            })
            .catch((error) => {
                console.warn('No se pudo obtener el siguiente episodio:', error);
                if (!cancelled) setResolved({ key, episode: null });
            });

        return () => {
            cancelled = true;
        };
    }, [key, itemId, seriesId, session]);

    return resolved?.key === key
        ? resolved.episode
        : null;
}
