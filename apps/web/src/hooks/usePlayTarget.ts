import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    resolvePlayTarget,
    type PlayTarget,
} from '@jellyfin-cinema/core/jellyfin/playTarget';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

interface ResolvedState {
    key: string;
    target: PlayTarget | null;
}

/**
 * Resuelve qué se reproducirá al pulsar "Reproducir" sobre `item`
 * (para mostrar "Continuar T2:E5", etc.). Mientras resuelve o si falla
 * devuelve null; el botón sigue funcionando vía playItem().
 */
export function usePlayTarget(
    item: MediaItem | null | undefined
): PlayTarget | null {

    const { session } = useAuth();
    const [resolved, setResolved] = useState<ResolvedState | null>(null);

    const itemId = item?.id;
    const itemType = item?.type;
    const episodeId = item?.episodeId;
    const progress = item?.progress;
    const seasonNumber = item?.seasonNumber;
    const episodeNumber = item?.episodeNumber;

    const key =
        `${itemId}|${itemType}|${episodeId}|${progress}|${seasonNumber}|${episodeNumber}`;

    useEffect(() => {
        if (!itemId || !itemType || !session) {
            return;
        }

        let cancelled = false;

        resolvePlayTarget(
            {
                id: itemId,
                type: itemType,
                episodeId,
                progress,
                seasonNumber,
                episodeNumber,
                title: '',
                image: '',
            },
            session
        )
            .then((target) => {
                if (!cancelled) setResolved({ key, target });
            })
            .catch(() => {
                if (!cancelled) setResolved({ key, target: null });
            });

        return () => {
            cancelled = true;
        };
    }, [key, itemId, itemType, episodeId, progress, seasonNumber, episodeNumber, session]);

    return resolved?.key === key
        ? resolved.target
        : null;
}
