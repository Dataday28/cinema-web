import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useMediaDetails } from './MediaDetailsContext';
import { useAuth } from './AuthContext';
import { resolvePlayTarget } from '../services/jellyfin/playTarget';
import type { MediaItem } from '../types/media';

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

const PLAY_ERROR_TIMEOUT_MS = 4000;

export function PlaybackProvider({children}: {children: ReactNode;}) {
    const navigate = useNavigate();
    const { closeMediaDetails } = useMediaDetails();
    const { session } = useAuth();

    const [resolvingItemId, setResolvingItemId] =
        useState<string | null>(null);
    const [playError, setPlayError] =
        useState<string | null>(null);

    const resolvingRef = useRef(false);

    const play = useCallback((
        itemId: string,
        options?: PlayOptions
    ) => {
        // El modal de detalles es estado global: cerrarlo antes de entrar al reproductor.
        closeMediaDetails();
        navigate(
            `/watch/${encodeURIComponent(itemId)}`,
            { replace: options?.replace ?? false }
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
        setPlayError(null);

        try {
            const target =
                await resolvePlayTarget(item, session);

            if (!target) {
                setPlayError(`No hay episodios disponibles para "${item.title}".`);
                return;
            }

            play(target.itemId, options);
        } catch (error) {
            console.error('No se pudo resolver qué reproducir', error);
            setPlayError(`No se pudo iniciar "${item.title}". Inténtalo de nuevo.`);
        } finally {
            resolvingRef.current = false;
            setResolvingItemId(null);
        }
    }, [play, session]);

    const closePlayer = useCallback(() => {
        navigate('/', { replace: true });
    }, [navigate]);

    useEffect(() => {
        if (!playError) return;

        const timer = window.setTimeout(
            () => setPlayError(null),
            PLAY_ERROR_TIMEOUT_MS
        );

        return () => window.clearTimeout(timer);
    }, [playError]);

    return (
        <PlaybackContext.Provider
            value={{
                play,
                playItem,
                resolvingItemId,
                closePlayer,
            }}
        >
            {children}

            {playError && (
                <div
                    role="alert"
                    className="
                        fixed bottom-6 left-1/2 z-400
                        -translate-x-1/2
                        rounded-md
                        bg-red-600/95
                        px-5 py-3
                        text-sm font-medium text-white
                        shadow-xl
                    "
                >
                    {playError}
                </div>
            )}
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
