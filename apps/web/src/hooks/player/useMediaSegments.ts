import { useEffect, useState } from 'react';
import { getMediaSegments } from '@jellyfin-cinema/core/jellyfin/segments';
import type { JellyfinSession } from '@jellyfin-cinema/core/jellyfin/auth';
import type { MediaSegment } from '@jellyfin-cinema/core/types/playback';

interface ResolvedSegments {
    itemId: string;
    segments: MediaSegment[];
}

const NO_SEGMENTS: MediaSegment[] = [];

/**
 * Segmentos (Intro/Recap/Outro) del elemento en reproducción.
 * Lista vacía mientras carga, si no hay segmentos o si la petición falla:
 * el reproductor funciona igual sin ellos.
 */
export function useMediaSegments(
    itemId: string | undefined,
    session: JellyfinSession | null
): MediaSegment[] {

    const [resolved, setResolved] =
        useState<ResolvedSegments | null>(null);

    const accessToken = session?.accessToken;

    useEffect(() => {
        if (!itemId || !accessToken) {
            return;
        }

        let cancelled = false;

        getMediaSegments(itemId, accessToken)
            .then((segments) => {
                if (!cancelled) setResolved({ itemId, segments });
            })
            .catch((error) => {
                console.warn('No se pudieron obtener los segmentos:', error);
                if (!cancelled) setResolved({ itemId, segments: NO_SEGMENTS });
            });

        return () => {
            cancelled = true;
        };
    }, [itemId, accessToken]);

    return resolved && resolved.itemId === itemId
        ? resolved.segments
        : NO_SEGMENTS;
}
