import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    getLibraryPage,
    type LibraryQuery,
} from '@jellyfin-cinema/core/jellyfin/library';
import { getJellyfinErrorMessage } from '@jellyfin-cinema/core/jellyfin/errors';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

/** Múltiplo de 2, 3, 4, 6 y 8: filas completas en casi cualquier ancho. */
const PAGE_SIZE = 48;

interface LibraryState {
    /** Consulta (+ reintento) a la que pertenecen estos datos. */
    key: string;
    items: MediaItem[];
    totalCount: number;
    error: boolean;
    /** Mensaje según el tipo de error (sin red, timeout, servidor…). */
    errorMessage: string | null;
    isLoadingMore: boolean;
    loadMoreError: boolean;
}

/**
 * Lista paginada de Películas o Series con filtros. Al cambiar la consulta
 * se descarta lo anterior (estado asociado a `key`, sin setState síncrono
 * en efectos) y se ignoran respuestas de consultas viejas.
 */
export function useLibraryItems(query: LibraryQuery) {
    const { session } = useAuth();
    const [state, setState] = useState<LibraryState | null>(null);
    const [retryToken, setRetryToken] = useState(0);

    const key = JSON.stringify([
        query.kind,
        query.sort,
        query.played,
        query.genreId ?? '',
        session?.userId ?? '',
        retryToken,
    ]);

    // Clave vigente, para descartar respuestas de "cargar más" obsoletas.
    const keyRef = useRef(key);
    const loadingMoreRef = useRef(false);

    useEffect(() => {
        keyRef.current = key;
        loadingMoreRef.current = false;
    }, [key]);

    const { kind, sort, played, genreId } = query;

    useEffect(() => {
        if (!session) return;

        let cancelled = false;

        getLibraryPage(
            { kind, sort, played, genreId },
            session,
            0,
            PAGE_SIZE
        )
            .then((page) => {
                if (cancelled) return;

                setState({
                    key,
                    items: page.items,
                    totalCount: page.totalCount,
                    error: false,
                    errorMessage: null,
                    isLoadingMore: false,
                    loadMoreError: false,
                });
            })
            .catch((error) => {
                if (cancelled) return;

                console.error('Error cargando la biblioteca:', error);

                setState({
                    key,
                    items: [],
                    totalCount: 0,
                    error: true,
                    errorMessage: getJellyfinErrorMessage(error),
                    isLoadingMore: false,
                    loadMoreError: false,
                });
            });

        return () => {
            cancelled = true;
        };
    }, [key, kind, sort, played, genreId, session]);

    const current = state?.key === key ? state : null;

    const hasMore =
        current !== null &&
        !current.error &&
        current.items.length < current.totalCount;

    const loadMore = useCallback(async () => {
        if (
            !session ||
            !current ||
            !hasMore ||
            loadingMoreRef.current
        ) {
            return;
        }

        const requestKey = key;
        const startIndex = current.items.length;

        loadingMoreRef.current = true;

        setState((previous) =>
            previous?.key === requestKey
                ? { ...previous, isLoadingMore: true, loadMoreError: false }
                : previous
        );

        try {
            const page = await getLibraryPage(
                { kind, sort, played, genreId },
                session,
                startIndex,
                PAGE_SIZE
            );

            if (keyRef.current !== requestKey) return;

            setState((previous) => {
                if (previous?.key !== requestKey) return previous;

                // Evitar duplicados si la biblioteca cambió entre páginas.
                const seen = new Set(previous.items.map((item) => item.id));

                return {
                    ...previous,
                    items: [
                        ...previous.items,
                        ...page.items.filter((item) => !seen.has(item.id)),
                    ],
                    // Sin resultados nuevos: dar la lista por terminada.
                    totalCount: page.items.length === 0
                        ? previous.items.length
                        : page.totalCount,
                    isLoadingMore: false,
                };
            });
        } catch (error) {
            if (keyRef.current !== requestKey) return;

            console.error('Error cargando más títulos:', error);

            setState((previous) =>
                previous?.key === requestKey
                    ? { ...previous, isLoadingMore: false, loadMoreError: true }
                    : previous
            );
        } finally {
            if (keyRef.current === requestKey) {
                loadingMoreRef.current = false;
            }
        }
    }, [session, current, hasMore, key, kind, sort, played, genreId]);

    const retry = useCallback(() => {
        setRetryToken((token) => token + 1);
    }, []);

    return {
        items: current?.items ?? [],
        totalCount: current?.totalCount ?? 0,
        isLoading: current === null,
        error: current?.error ?? false,
        errorMessage: current?.errorMessage ?? null,
        hasMore,
        isLoadingMore: current?.isLoadingMore ?? false,
        loadMoreError: current?.loadMoreError ?? false,
        loadMore,
        retry,
    };
}
