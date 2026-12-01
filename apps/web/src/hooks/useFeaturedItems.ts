import { useMemo } from 'react';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

function shuffle<T>(items: T[]): T[] {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        const current = result[i];
        const other = result[j];

        // i y j están siempre dentro del rango; la comprobación es para el tipo.
        if (current === undefined || other === undefined) continue;

        result[i] = other;
        result[j] = current;
    }

    return result;
}

export function useFeaturedItems(
    movies: MediaItem[],
    series: MediaItem[],
    maxItems = 8
): MediaItem[] {
    return useMemo(() => {
        const unique = new Map<string, MediaItem>();

        for (const item of [...movies, ...series]) {
            unique.set(item.id, item);
        }

        return shuffle([...unique.values()])
            .slice(0, maxItems);
    }, [movies, series, maxItems]);
}