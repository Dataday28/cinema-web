import {
    useCallback,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import { FavoritesContext } from './favoritesContext';
import { useToast } from '../hooks/useToast';
import { setFavorite } from '@jellyfin-cinema/core/jellyfin/userData';
import { getJellyfinErrorMessage } from '@jellyfin-cinema/core/jellyfin/errors';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

const NO_OVERRIDES: Record<string, boolean> = {};

interface FavoriteOverrides {
    /** Usuario al que pertenecen los cambios (se descartan al cambiar). */
    userId: string | null;
    values: Record<string, boolean>;
}

/**
 * Los MediaItem llegan de muchas consultas distintas (filas, detalles,
 * cuadrículas…). En vez de recargarlas, se guarda aquí el último estado
 * conocido de cada id tras un cambio, y tiene prioridad sobre `item.isFavorite`.
 */
export function FavoritesProvider({ children }: { children: ReactNode }) {
    const { session } = useAuth();
    const { showToast } = useToast();

    const userId = session?.userId ?? null;

    const [overrides, setOverrides] = useState<FavoriteOverrides>({
        userId,
        values: {},
    });
    const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
    const pendingRef = useRef(new Set<string>());

    // Al cambiar de usuario, olvidar los cambios del anterior.
    const values =
        overrides.userId === userId
            ? overrides.values
            : NO_OVERRIDES;

    const setOverride = useCallback((id: string, value: boolean) => {
        setOverrides((current) => ({
            userId,
            values: {
                ...(current.userId === userId ? current.values : {}),
                [id]: value,
            },
        }));
    }, [userId]);

    const setPending = useCallback((id: string, pending: boolean) => {
        if (pending) {
            pendingRef.current.add(id);
        } else {
            pendingRef.current.delete(id);
        }

        setPendingIds(new Set(pendingRef.current));
    }, []);

    const isFavorite = useCallback((item: MediaItem) =>
        values[item.id] ?? item.isFavorite ?? false,
    [values]);

    const isPending = useCallback((item: MediaItem) =>
        pendingIds.has(item.id),
    [pendingIds]);

    const toggleFavorite = useCallback(async (item: MediaItem) => {
        // `id` es la película o la serie (también en episodios): "Mi lista" guarda títulos.
        const id = item.id;

        if (!session || pendingRef.current.has(id)) {
            return;
        }

        const previous = values[id] ?? item.isFavorite ?? false;
        const next = !previous;

        setOverride(id, next);
        setPending(id, true);

        try {
            const confirmed = await setFavorite(id, next, session);

            setOverride(id, confirmed);

            showToast({
                variant: 'success',
                message: confirmed
                    ? `"${item.title}" se añadió a Mi lista.`
                    : `"${item.title}" se quitó de Mi lista.`,
            });
        } catch (error) {
            console.error('No se pudo actualizar Mi lista:', error);

            setOverride(id, previous);

            showToast({
                variant: 'error',
                message: `No se pudo actualizar Mi lista para "${item.title}". ${getJellyfinErrorMessage(error)}`,
            });
        } finally {
            setPending(id, false);
        }
    }, [session, values, setOverride, setPending, showToast]);

    const value = useMemo(() => ({
        isFavorite,
        toggleFavorite,
        isPending,
    }), [isFavorite, toggleFavorite, isPending]);

    return (
        <FavoritesContext.Provider value={value}>
            {children}
        </FavoritesContext.Provider>
    );
}
