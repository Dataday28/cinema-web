import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    getGenres,
    type JellyfinGenre,
    type LibraryKind,
} from '@jellyfin-cinema/core/jellyfin/library';

interface ResolvedGenres {
    kind: LibraryKind;
    genres: JellyfinGenre[];
}

const NO_GENRES: JellyfinGenre[] = [];

/** Géneros de Películas o Series para el filtro (vacío si falla: no es crítico). */
export function useLibraryGenres(kind: LibraryKind): JellyfinGenre[] {
    const { session } = useAuth();
    const [resolved, setResolved] = useState<ResolvedGenres | null>(null);

    useEffect(() => {
        if (!session) return;

        let cancelled = false;

        getGenres(session, kind)
            .then((genres) => {
                if (!cancelled) setResolved({ kind, genres });
            })
            .catch((error) => {
                console.warn('No se pudieron cargar los géneros:', error);
                if (!cancelled) setResolved({ kind, genres: NO_GENRES });
            });

        return () => {
            cancelled = true;
        };
    }, [kind, session]);

    return resolved?.kind === kind
        ? resolved.genres
        : NO_GENRES;
}
