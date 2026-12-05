import Ionicons from '@expo/vector-icons/Ionicons';
import { getMediaTrailers, type TrailerInfo } from '@jellyfin-cinema/core/jellyfin/trailers';
import { sortTrailers } from '@jellyfin-cinema/core/utils/trailerSelector';
import { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Platform,
    Pressable,
    StyleSheet,
    TVFocusGuideView,
    View,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import type { StoredSession } from '../jellyfin/session';
import { LocalTrailer } from './LocalTrailer';
import { YouTubeTrailer } from './YouTubeTrailer';

/**
 * waiting: esperando la demora, pidiendo tráileres o cargando YouTube.
 * playing: el tráiler se ve sobre la imagen.
 * fading:  el tráiler terminó y se está desvaneciendo.
 * done:    solo imagen (sin tráiler, error, detenido o terminado).
 */
type TrailerPhase = 'waiting' | 'playing' | 'fading' | 'done';

/** Como la web: demora antes de buscar el tráiler, desvanecido y volumen. */
const START_DELAY_MS = 1500;
const FADE_MS = 700;
const LANGUAGE = 'es';
/**
 * Margen que se deja fuera arriba y abajo: ahí YouTube pinta el título del
 * vídeo y "Más vídeos" sobre la imagen (no se pueden quitar con sus opciones).
 */
const OVERSCAN = 60;

interface Props {
    /** Elemento cuyos tráileres remotos se buscan. Montar con `key={itemId}`. */
    itemId: string;
    /** Espera antes de buscar el tráiler (por defecto 1,5 s, como la web). */
    startDelayMs?: number;
    session: StoredSession;
    /** Tamaño del contenedor: el vídeo 16:9 lo cubre entero (recortando). */
    width: number;
    height: number;
    /** Si pasa a `false` con el tráiler en marcha, se detiene y queda la imagen. */
    enabled: boolean;
    muted: boolean;
    /** `true` mientras hay o puede haber tráiler (para pausar un carrusel). */
    onActiveChange?: (active: boolean) => void;
    /** `true` mientras el tráiler se ve: mostrar el botón de sonido. */
    onPlayingChange?: (playing: boolean) => void;
    /** El tráiler terminó de forma natural (tras el desvanecido). */
    onEnded?: () => void;
}

/**
 * Tráiler sobre la imagen de un hero (V12.6c), como
 * `TrailerBackdrop` de la web: tras una pequeña demora busca los tráileres
 * (`core`), elige el mejor en español y lo muestra con un fundido; si no hay
 * o falla, prueba el siguiente o deja la imagen. Solo pinta el vídeo: el botón
 * de sonido lo coloca cada pantalla (`onPlayingChange`).
 *
 * V12.7d3: primero los tráileres locales de Jellyfin (reproductor nativo,
 * `LocalTrailer`); si no hay o fallan, los de YouTube (`YouTubeTrailer`).
 * En la TV solo los locales: YouTube (WebView) era demasiado pesado; sin
 * tráiler local queda la imagen.
 */
export function TrailerBackdrop({
    itemId,
    startDelayMs = START_DELAY_MS,
    session,
    width,
    height,
    enabled,
    muted,
    onActiveChange,
    onPlayingChange,
    onEnded,
}: Props) {
    const [phase, setPhase] = useState<TrailerPhase>('waiting');
    const [trailers, setTrailers] = useState<TrailerInfo[]>([]);
    const [trailerIndex, setTrailerIndex] = useState(0);
    const [buffering, setBuffering] = useState(false);
    const opacity = useRef(new Animated.Value(0)).current;

    // Desactivado con el tráiler ya pedido o en marcha → detener y dejar la
    // imagen (no se reanuda, como la web).
    const [previousEnabled, setPreviousEnabled] = useState(enabled);

    if (previousEnabled !== enabled) {
        setPreviousEnabled(enabled);

        if (!enabled && trailers.length > 0 && (phase === 'waiting' || phase === 'playing')) {
            setPhase('done');
        }
    }

    const needsTrailers = enabled && phase === 'waiting' && trailers.length === 0;

    useEffect(() => {
        if (!needsTrailers) return;

        let cancelled = false;

        const timer = setTimeout(() => {
            getMediaTrailers({ itemId, userId: session.userId, accessToken: session.accessToken })
                .then((found) => {
                    if (cancelled) return;

                    const sorted = sortTrailers(
                        Platform.isTV ? found.filter((trailer) => trailer.provider === 'local') : found,
                        LANGUAGE
                    );

                    if (sorted.length === 0) {
                        setPhase('done');
                        return;
                    }

                    setTrailers(sorted);
                    setTrailerIndex(0);
                })
                .catch(() => {
                    // Sin detalles en el registro: solo se queda la imagen.
                    if (!cancelled) setPhase('done');
                });
        }, startDelayMs);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [needsTrailers, itemId, session, startDelayMs]);

    // Fundido de entrada al reproducir y de salida al terminar; mientras carga
    // más vídeo se ve la imagen (no la rueda de YouTube).
    const visible = phase === 'playing' && !buffering;

    useEffect(() => {
        Animated.timing(opacity, {
            toValue: visible ? 1 : 0,
            duration: FADE_MS,
            useNativeDriver: true,
        }).start();
    }, [visible, opacity]);

    const endedRef = useRef(onEnded);

    useEffect(() => {
        endedRef.current = onEnded;
    });

    useEffect(() => {
        if (phase !== 'fading') return;

        const timer = setTimeout(() => {
            setPhase('done');
            endedRef.current?.();
        }, FADE_MS);

        return () => clearTimeout(timer);
    }, [phase]);

    const active = enabled && phase !== 'done';
    const activeRef = useRef(onActiveChange);

    useEffect(() => {
        activeRef.current = onActiveChange;
    });

    useEffect(() => {
        activeRef.current?.(active);
    }, [active]);

    const trailer = trailers[trailerIndex];
    const showPlayer = enabled && trailer !== undefined && phase !== 'done';
    const playing = showPlayer && phase === 'playing';
    const playingRef = useRef(onPlayingChange);

    useEffect(() => {
        playingRef.current = onPlayingChange;
    });

    useEffect(() => {
        playingRef.current?.(playing);
    }, [playing]);

    useEffect(
        () => () => {
            activeRef.current?.(false);
            playingRef.current?.(false);
        },
        []
    );

    if (!showPlayer) return null;

    const handleError = () => {
        const nextIndex = trailerIndex + 1;

        setBuffering(false);

        if (trailers[nextIndex]) {
            setTrailerIndex(nextIndex);
            setPhase('waiting');
            return;
        }

        setPhase('done');
    };

    // Equivalente a "cover" para el vídeo 16:9, más el margen de arriba y abajo.
    const videoWidth = Math.max(width, ((height + OVERSCAN * 2) * 16) / 9);
    const videoHeight = (videoWidth * 9) / 16;

    const box = {
        position: 'absolute' as const,
        width: videoWidth,
        height: videoHeight,
        left: (width - videoWidth) / 2,
        top: (height - videoHeight) / 2,
    };
    // Local (V12.7d3): el reproductor nativo cubre la caja ("cover"), sin márgenes ni ampliación.
    const localBox = { position: 'absolute' as const, left: 0, top: 0, width, height };
    const callbacks = {
        muted,
        onReady: () => setPhase((value) => (value === 'waiting' ? 'playing' : value)),
        onEnded: () => setPhase((value) => (value === 'playing' ? 'fading' : value)),
        onError: handleError,
        onBuffering: setBuffering,
    };
    const local = trailer.provider === 'local';
    const player = local ? (
        <LocalTrailer key={`local-${trailer.id}`} trailerId={trailer.id} session={session} {...callbacks} />
    ) : (
        <YouTubeTrailer key={trailer.id} videoId={trailer.id} {...callbacks} />
    );

    return (
        <Animated.View style={[styles.layer, { opacity }]} pointerEvents="none">
            {/* TV: el reproductor es enfocable y le quitaría el foco al mando;
                aquí no se puede enfocar nada (V12.7d). */}
            {Platform.isTV ? (
                <TVFocusGuideView focusable={false} style={localBox}>
                    {player}
                </TVFocusGuideView>
            ) : (
                <View style={local ? localBox : box}>{player}</View>
            )}
        </Animated.View>
    );
}

/** Botón de sonido del tráiler (lo coloca cada pantalla encima de todo). */
export function TrailerSoundButton({
    muted,
    onPress,
    style,
}: {
    muted: boolean;
    onPress: () => void;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Activar sonido del tráiler' : 'Silenciar tráiler'}
            hitSlop={8}
            style={({ pressed }) => [styles.sound, pressed && styles.soundPressed, style]}
        >
            <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={20} color="#fff" />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    layer: {
        ...StyleSheet.absoluteFill,
        overflow: 'hidden',
    },
    sound: {
        position: 'absolute',
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.6)',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    soundPressed: {
        backgroundColor: 'rgba(0,0,0,0.7)',
    },
});
