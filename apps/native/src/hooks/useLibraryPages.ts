import { getLibraryPage, type LibraryQuery } from '@jellyfin-cinema/core/jellyfin/library';
import { useCallback, useEffect, useState } from 'react';

import { classifyError } from '../jellyfin/client';
import { toPosterItem, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';

/** Mismo tamaño de página que la web (V5.2). */
const PAGE_SIZE = 48;

interface PagesState {
    /** Filtros a los que pertenecen estos datos. */
    key: string;
    status: 'loading' | 'ready' | 'error';
    items: PosterItem[];
    total: number;
    loadingMore: boolean;
    /** Falló una página siguiente (los títulos ya cargados se conservan). */
    moreError: boolean;
    /** Aumenta con "Reintentar" para repetir la primera página. */
    attempt: number;
}

const initial = (key: string, attempt = 0): PagesState => ({
    key,
    status: 'loading',
    items: [],
    total: 0,
    loadingMore: false,
    moreError: false,
    attempt,
});

function errorMessage(error: unknown): string {
    return classifyError(error) === 'network'
        ? 'No se pudo conectar con el servidor.'
        : 'No se pudo cargar la biblioteca.';
}

/** Añade sin repetir: entre páginas el orden puede moverse si cambia la biblioteca. */
function appendUnique(current: PosterItem[], next: PosterItem[]): PosterItem[] {
    const seen = new Set(current.map((item) => item.key));

    return [...current, ...next.filter((item) => !seen.has(item.key))];
}

/**
 * Películas o Series con filtros y carga infinita (como `useLibraryItems` de la
 * web), con `getLibraryPage` de `@jellyfin-cinema/core`.
 */
export function useLibraryPages(session: StoredSession | null, query: LibraryQuery) {
    const { kind, sort, played, genreId } = query;
    const key = `${kind}|${sort}|${played}|${genreId ?? ''}`;
    const [state, setState] = useState<PagesState>(() => initial(key));
    const [errorText, setErrorText] = useState('');

    // Filtros nuevos: empezar de cero (ajuste durante el render, sin efecto).
    if (state.key !== key) setState(initial(key));

    // Primera página.
    useEffect(() => {
        if (!session) return;

        let cancelled = false;

        getLibraryPage({ kind, sort, played, genreId }, session, 0, PAGE_SIZE)
            .then((page) => {
                if (cancelled) return;

                setState((current) =>
                    current.key === key
                        ? { ...current, status: 'ready', items: page.items.map(toPosterItem), total: page.totalCount }
                        : current
                );
            })
            .catch((error: unknown) => {
                if (cancelled) return;

                setErrorText(errorMessage(error));
                setState((current) => (current.key === key ? { ...current, status: 'error' } : current));
            });

        return () => {
            cancelled = true;
        };
    }, [session, key, kind, sort, played, genreId, state.attempt]);

    const loadMore = useCallback(() => {
        if (!session) return;
        if (state.status !== 'ready' || state.loadingMore || state.items.length >= state.total) return;

        const pageKey = state.key;

        setState((current) => ({ ...current, loadingMore: true, moreError: false }));

        getLibraryPage({ kind, sort, played, genreId }, session, state.items.length, PAGE_SIZE)
            .then((page) => {
                setState((current) =>
                    current.key === pageKey
                        ? {
                              ...current,
                              loadingMore: false,
                              items: appendUnique(current.items, page.items.map(toPosterItem)),
                              total: page.totalCount,
                          }
                        : current
                );
            })
            .catch(() => {
                setState((current) =>
                    current.key === pageKey ? { ...current, loadingMore: false, moreError: true } : current
                );
            });
    }, [session, state, kind, sort, played, genreId]);

    const retry = useCallback(() => {
        setState((current) => initial(current.key, current.attempt + 1));
    }, []);

    return {
        status: state.status,
        items: state.items,
        total: state.total,
        loadingMore: state.loadingMore,
        moreError: state.moreError,
        hasMore: state.items.length < state.total,
        errorText,
        loadMore,
        retry,
    };
}
