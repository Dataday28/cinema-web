import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getFavorites } from '@jellyfin-cinema/core/jellyfin/library';
import { getJellyfinErrorMessage } from '@jellyfin-cinema/core/jellyfin/errors';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

interface FavoritesState {
    key: string;
    items: MediaItem[];
    errorMessage: string | null;
}

/**
 * Contenido de "Mi lista" desde Jellyfin. Se vuelve a pedir en cada visita
 * a la página; los cambios hechos durante la visita los refleja
 * `useFavorites().isFavorite` sin recargar.
 */
export function useFavoriteItems() {
    const { session } = useAuth();
    const [state, setState] = useState<FavoritesState | null>(null);
    const [retryToken, setRetryToken] = useState(0);

    const key = `${session?.userId ?? ''}|${retryToken}`;

    useEffect(() => {
        if (!session) return;

        let cancelled = false;

        getFavorites(session)
            .then((page) => {
                if (!cancelled) setState({ key, items: page.items, errorMessage: null });
            })
            .catch((error) => {
                console.error('Error cargando Mi lista:', error);
                if (!cancelled) {
                    setState({ key, items: [], errorMessage: getJellyfinErrorMessage(error) });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [key, session]);

    const retry = useCallback(() => {
        setRetryToken((token) => token + 1);
    }, []);

    const current = state?.key === key ? state : null;

    return {
        items: current?.items ?? [],
        isLoading: current === null,
        error: current?.errorMessage != null,
        errorMessage: current?.errorMessage ?? null,
        retry,
    };
}
