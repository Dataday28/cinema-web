import type { MediaItem } from '../types/media';

/**
 * En los episodios, `id` es la serie y "Mi lista" guarda la serie, pero el
 * favorito que trae Jellyfin con el episodio es el del episodio (por eso el
 * mapper deja `isFavorite` sin definir). Devuelve las series cuyo estado
 * hay que consultar, sin repetir.
 */
export function getSeriesIdsWithUnknownFavorite(items: readonly MediaItem[]): string[] {
    const ids = new Set<string>();

    for (const item of items) {
        if (item.type === 'episode' && item.isFavorite === undefined) {
            ids.add(item.id);
        }
    }

    return [...ids];
}

/** Copia el favorito de cada serie en sus episodios (los demás, sin cambios). */
export function applySeriesFavorites(
    items: readonly MediaItem[],
    favoriteBySeriesId: ReadonlyMap<string, boolean>
): MediaItem[] {
    return items.map((item) => {
        if (item.type !== 'episode' || item.isFavorite !== undefined) {
            return item;
        }

        const isFavorite = favoriteBySeriesId.get(item.id);

        return isFavorite === undefined ? item : { ...item, isFavorite };
    });
}
