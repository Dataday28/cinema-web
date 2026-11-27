import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    searchLibrary,
    type SearchResults,
} from '../services/jellyfin/search';

/** Por debajo de esto no se busca (resultados demasiado amplios). */
export const MIN_SEARCH_LENGTH = 2;

interface SearchState {
    key: string;
    results: SearchResults | null;
    error: boolean;
}

/**
 * Resultados para `query` (ya con debounce desde el Navbar). Cada búsqueda
 * nueva aborta la anterior con AbortController.
 */
export function useSearchResults(query: string) {
    const { session } = useAuth();
    const [state, setState] = useState<SearchState | null>(null);
    const [retryToken, setRetryToken] = useState(0);

    const term = query.trim();
    const isSearchable = term.length >= MIN_SEARCH_LENGTH;
    const key = `${session?.userId ?? ''}|${term}|${retryToken}`;

    useEffect(() => {
        if (!session || !isSearchable) return;

        const controller = new AbortController();

        searchLibrary(term, session, controller.signal)
            .then((results) => {
                setState({ key, results, error: false });
            })
            .catch((error) => {
                if (controller.signal.aborted) return;

                console.error('Error en la búsqueda:', error);
                setState({ key, results: null, error: true });
            });

        return () => controller.abort();
    }, [key, term, isSearchable, session]);

    const retry = useCallback(() => {
        setRetryToken((token) => token + 1);
    }, []);

    const current = state?.key === key ? state : null;

    // Mientras llega la nueva búsqueda se mantienen los resultados anteriores
    // (atenuados en la página) para no parpadear en cada tecla.
    const previousResults =
        isSearchable ? state?.results ?? null : null;

    return {
        isSearchable,
        results: current ? current.results : previousResults,
        isLoading: isSearchable && current === null,
        error: current?.error ?? false,
        retry,
    };
}
