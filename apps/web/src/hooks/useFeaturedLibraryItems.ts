import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    getFeaturedLibraryItems,
    type LibraryKind,
} from '@jellyfin-cinema/core/jellyfin/library';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

interface ResolvedFeatured {
    kind: LibraryKind;
    items: MediaItem[];
}

const NO_ITEMS: MediaItem[] = [];

/**
 * Títulos del carrusel del Hero de Películas/Series (aleatorios, como en
 * Inicio). Independientes de los filtros, para que el Hero no cambie al
 * filtrar. Lista vacía si falla: la página funciona sin Hero.
 */
export function useFeaturedLibraryItems(kind: LibraryKind): MediaItem[] {
    const { session } = useAuth();
    const [resolved, setResolved] = useState<ResolvedFeatured | null>(null);

    useEffect(() => {
        if (!session) return;

        let cancelled = false;

        getFeaturedLibraryItems(kind, session)
            .then((items) => {
                if (!cancelled) setResolved({ kind, items });
            })
            .catch((error) => {
                console.warn('No se pudieron cargar los destacados:', error);
                if (!cancelled) setResolved({ kind, items: NO_ITEMS });
            });

        return () => {
            cancelled = true;
        };
    }, [kind, session]);

    return resolved?.kind === kind
        ? resolved.items
        : NO_ITEMS;
}
