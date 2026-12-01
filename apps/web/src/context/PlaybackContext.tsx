import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { hasDetailsHistoryEntry } from '../utils/detailsHistory';
import { useMediaDetails } from './MediaDetailsContext';
import { useAuth } from './AuthContext';
import { useToast } from '../hooks/useToast';
import { getJellyfinErrorMessage } from '@jellyfin-cinema/core/jellyfin/errors';
import { resolvePlayTarget } from '@jellyfin-cinema/core/jellyfin/playTarget';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

export interface PlayOptions {
    /** Reemplazar la entrada del historial (p. ej. desde el propio reproductor). */
    replace?: boolean;
}

interface PlaybackContextValue {
    /** Reproduce un id ya reproducible (película o episodio). */
    play: (
        itemId: string,
        options?: PlayOptions
    ) => void;
    /**
     * Reproduce cualquier MediaItem: resuelve series al episodio
     * pendiente/siguiente y episodios a su id real.
     */
    playItem: (
        item: MediaItem,
        options?: PlayOptions
    ) => Promise<void>;
    /** Id (del MediaItem) que se está resolviendo, para feedback en botones. */
    resolvingItemId: string | null;
    closePlayer: () => void;
}

const PlaybackContext = createContext<PlaybackContextValue | undefined>(undefined);

export function PlaybackProvider({children}: {children: ReactNode;}) {
    const navigate = useNavigate();
    const { closeMediaDetails } = useMediaDetails();
    const { session } = useAuth();
    const { showToast } = useToast();

    const [resolvingItemId, setResolvingItemId] =
        useState<string | null>(null);

    const resolvingRef = useRef(false);

    // Estado de la ubicación actual, leído al reproducir sin recrear `play`
    // en cada navegación.
    const location = useLocation();
    const locationStateRef = useRef<unknown>(location.state);

    useEffect(() => {
        locationStateRef.current = location.state;
    }, [location.state]);

    const play = useCallback((
        itemId: string,
        options?: PlayOptions
    ) => {
        // Desde los detalles en móvil (entrada de historial propia, V9.4):
        // reemplazarla, para que Atrás desde el reproductor vuelva a la página
        // y no a una entrada de detalles ya cerrados.
        const replace =
            options?.replace ?? hasDetailsHistoryEntry(locationStateRef.current);

        // El modal de detalles es estado global: cerrarlo antes de entrar al reproductor.
        closeMediaDetails();
        navigate(
            `/watch/${encodeURIComponent(itemId)}`,
            { replace }
        );
    }, [closeMediaDetails, navigate]);

    const playItem = useCallback(async (
        item: MediaItem,
        options?: PlayOptions
    ) => {
        if (!session || resolvingRef.current) {
            return;
        }

        resolvingRef.current = true;
        setResolvingItemId(item.id);

        try {
            const target =
                await resolvePlayTarget(item, session);

            if (!target) {
                showToast({
                    variant: 'error',
                    message: `No hay episodios disponibles para "${item.title}".`,
                });
                return;
            }

            play(target.itemId, options);
        } catch (error) {
            console.error('No se pudo resolver qué reproducir', error);
            showToast({
                variant: 'error',
                message: `No se pudo iniciar "${item.title}". ${getJellyfinErrorMessage(error)}`,
            });
        } finally {
            resolvingRef.current = false;
            setResolvingItemId(null);
        }
    }, [play, session, showToast]);

    const closePlayer = useCallback(() => {
        navigate('/', { replace: true });
    }, [navigate]);

    const value = useMemo(() => ({
        play,
        playItem,
        resolvingItemId,
        closePlayer,
    }), [play, playItem, resolvingItemId, closePlayer]);

    return (
        <PlaybackContext.Provider
            value={value}
        >
            {children}
        </PlaybackContext.Provider>
    );
}

export function usePlayback() {

    const context =
        useContext(PlaybackContext);

    if (!context) {
        throw new Error(
            'usePlayback debe utilizarse dentro de PlaybackProvider'
        );
    }

    return context;
}
