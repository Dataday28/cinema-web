import { useCallback, useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreviewSettings } from '../../context/PreviewSettingsContext';
import { getMediaTrailers, type TrailerInfo } from '../../services/jellyfin/traileres';
import { sortTrailers } from '../../utils/trailerSelector';
import { activatePreview, subscribeToPreview } from '../../utils/previewCoordinator';
import { TrailerPlayer } from './TrailerPlayer';

/**
 * waiting: esperando la demora, pidiendo tráileres o cargando YouTube.
 * playing: el tráiler se ve sobre la imagen.
 * fading:  el tráiler terminó y se está desvaneciendo.
 * done:    solo imagen (sin tráiler, error, detenido o terminado).
 */
type TrailerPhase = 'waiting' | 'playing' | 'fading' | 'done';

const FADE_MS = 700;

interface TrailerBackdropProps {
    /** Elemento cuyos tráileres remotos se buscan (serie para episodios). */
    itemId: string;
    /** Si pasa a `false` con el tráiler empezado, se detiene y queda la imagen. */
    enabled: boolean;
    muted: boolean;
    onToggleMute: () => void;
    /**
     * Avisar al coordinador de vistas previas al empezar (detiene las demás).
     * Siempre se escucha: si otra vista previa empieza, este tráiler se detiene.
     */
    announce?: boolean;
    /** `true` mientras hay o puede haber tráiler (para pausar un carrusel). */
    onActiveChange?: (active: boolean) => void;
    /** El tráiler terminó de forma natural (tras el desvanecido). */
    onEnded?: () => void;
    /**
     * El botón de sonido desapareció (tráiler terminado/detenido) teniendo el
     * foco: mover el foco a otro control para no perderlo.
     */
    onSoundButtonHidden?: () => void;
    /** Posición del botón de sonido dentro del contenedor (`relative`). */
    soundButtonClassName?: string;
}

/**
 * Tráiler (local de Jellyfin o, si no hay, de YouTube; V12.7d3) a pantalla completa del contenedor, sobre su imagen de
 * fondo, como en las vistas previas. Montarlo con `key={itemId}`: el estado
 * pertenece a un único elemento. Sin tráiler o si falla, no pinta nada y se
 * sigue viendo la imagen del contenedor.
 */
export function TrailerBackdrop({
    itemId,
    enabled,
    muted,
    onToggleMute,
    announce = false,
    onActiveChange,
    onEnded,
    onSoundButtonHidden,
    soundButtonClassName = '',
}: TrailerBackdropProps) {
    const { session } = useAuth();
    const { settings } = usePreviewSettings();
    // useId en vez de crypto.randomUUID (no existe en http fuera de localhost).
    const instanceId = useId();

    const [phase, setPhase] = useState<TrailerPhase>('waiting');
    const [trailers, setTrailers] = useState<TrailerInfo[]>([]);
    const [trailerIndex, setTrailerIndex] = useState(0);

    // Desactivado con el tráiler ya en marcha → detener y dejar la imagen
    // (no se reanuda: evita que vuelva a empezar al hacer scroll, etc.).
    const [previousEnabled, setPreviousEnabled] = useState(enabled);

    if (previousEnabled !== enabled) {
        setPreviousEnabled(enabled);

        if (!enabled && trailers.length > 0 && (phase === 'waiting' || phase === 'playing')) {
            setPhase('done');
        }
    }

    const needsTrailers =
        enabled && session !== null && phase === 'waiting' && trailers.length === 0;

    const announceStart = useEffectEvent(() => {
        if (announce) {
            activatePreview(instanceId);
        }
    });

    useEffect(() => {
        if (!needsTrailers || !session) {
            return;
        }

        let cancelled = false;

        const timeout = window.setTimeout(async () => {
            try {
                const found = await getMediaTrailers({
                    itemId,
                    userId: session.userId,
                    accessToken: session.accessToken,
                });

                if (cancelled) return;

                const sorted = sortTrailers(found, settings.language);

                if (sorted.length === 0) {
                    setPhase('done');
                    return;
                }

                announceStart();
                setTrailers(sorted);
                setTrailerIndex(0);
            } catch (error) {
                if (cancelled) return;

                console.warn('Error cargando tráiler:', error);
                setPhase('done');
            }
        }, settings.delay);

        return () => {
            cancelled = true;
            window.clearTimeout(timeout);
        };
    }, [needsTrailers, itemId, session, settings.delay, settings.language]);

    // Otra vista previa/tráiler empezó → detener este.
    useEffect(() => {
        return subscribeToPreview((activeId) => {
            if (activeId === instanceId) return;

            setPhase((current) =>
                current === 'waiting' || current === 'playing' ? 'done' : current
            );
        });
    }, [instanceId]);

    const emitEnded = useEffectEvent(() => onEnded?.());

    useEffect(() => {
        if (phase !== 'fading') return;

        const timeout = window.setTimeout(() => {
            setPhase('done');
            emitEnded();
        }, FADE_MS);

        return () => window.clearTimeout(timeout);
    }, [phase]);

    const active = enabled && phase !== 'done';
    const emitActive = useEffectEvent((value: boolean) => onActiveChange?.(value));

    useEffect(() => {
        emitActive(active);
    }, [active]);

    useEffect(() => {
        return () => emitActive(false);
    }, []);

    const handleReady = useCallback(() => {
        setPhase((current) => (current === 'waiting' ? 'playing' : current));
    }, []);

    const handleEnded = useCallback(() => {
        setPhase((current) => (current === 'playing' ? 'fading' : current));
    }, []);

    const handleError = useCallback(() => {
        const nextIndex = trailerIndex + 1;

        if (trailers[nextIndex]) {
            setTrailerIndex(nextIndex);
            setPhase('waiting');
            return;
        }

        setPhase('done');
    }, [trailerIndex, trailers]);

    const trailer = trailers[trailerIndex];
    const showPlayer = enabled && trailer !== undefined && phase !== 'done';
    const showSoundButton = showPlayer && phase === 'playing';

    // Al quitar un elemento enfocado del DOM el foco va a <body> (en el modal
    // escaparía de la trampa de Tab): devolverlo a un control cercano.
    const soundButtonFocused = useRef(false);

    const restoreFocus = useEffectEvent(() => {
        if (!soundButtonFocused.current) return;

        soundButtonFocused.current = false;

        if (document.activeElement === null || document.activeElement === document.body) {
            onSoundButtonHidden?.();
        }
    });

    useEffect(() => {
        if (!showSoundButton) return;

        // Se comprueba un frame después de retirar el botón, cuando el
        // navegador ya movió el foco a <body>.
        return () => {
            window.requestAnimationFrame(() => restoreFocus());
        };
    }, [showSoundButton]);

    if (!showPlayer) {
        return null;
    }

    return (
        <>
            <div
                aria-hidden="true"
                className={`
                    pointer-events-none
                    absolute inset-0
                    overflow-hidden
                    [container-type:size]
                    transition-opacity duration-700 ease-in-out
                    motion-reduce:transition-none
                    ${phase === 'playing' ? 'opacity-100' : 'opacity-0'}
                `}
            >
                {/* Equivalente a object-cover para el iframe 16:9. */}
                <div
                    className="
                        absolute left-1/2 top-1/2
                        h-[max(100cqh,56.25cqw)]
                        w-[max(100cqw,177.78cqh)]
                        -translate-x-1/2 -translate-y-1/2
                    "
                >
                    {/* Local de Jellyfin o de YouTube (V12.7d3). */}
                    <TrailerPlayer
                        key={`${trailer.provider}-${trailer.id}`}
                        trailer={trailer}
                        muted={muted}
                        syncMuteOnReady
                        onReady={handleReady}
                        onEnded={handleEnded}
                        onError={handleError}
                    />
                </div>
            </div>

            {showSoundButton && (
                <button
                    type="button"
                    onFocus={() => { soundButtonFocused.current = true; }}
                    onBlur={() => { soundButtonFocused.current = false; }}
                    onClick={(event) => {
                        event.stopPropagation();
                        onToggleMute();
                    }}
                    aria-label={muted ? 'Activar sonido del tráiler' : 'Silenciar tráiler'}
                    title={muted ? 'Activar sonido' : 'Silenciar'}
                    className={`
                        absolute z-20
                        flex h-10 w-10
                        pointer-coarse:h-11 pointer-coarse:w-11
                        items-center justify-center
                        rounded-full
                        border border-white/60
                        bg-black/40 text-white
                        backdrop-blur-sm
                        transition-colors
                        hover:bg-black/70
                        cursor-pointer
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-sky-400
                        ${soundButtonClassName}
                    `}
                >
                    {muted
                        ? <VolumeX aria-hidden="true" size={18} />
                        : <Volume2 aria-hidden="true" size={18} />
                    }
                </button>
            )}
        </>
    );
}
