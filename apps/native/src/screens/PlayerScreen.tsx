import { useEvent, useEventListener } from 'expo';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayMethod } from '@jellyfin/sdk/lib/generated-client/models';

import { classifyError } from '../jellyfin/client';
import { getPlayback, reportProgress, reportStart, reportStopped, type NativePlayback } from '../jellyfin/playback';
import type { StoredSession } from '../jellyfin/session';

interface Props {
    session: StoredSession;
    itemId: string;
    onClose: () => void;
}

const METHOD_LABEL: Record<string, string> = {
    DirectPlay: 'Reproducción directa',
    DirectStream: 'Transmisión directa (audio convertido)',
    Transcode: 'Conversión en el servidor',
};

/** Los informes de progreso fallidos no deben interrumpir la reproducción. */
const ignore = () => {};

/**
 * Reproductor de la prueba de concepto (V12.0 paso 3b) con expo-video
 * (ExoPlayer/Media3). Controles nativos de Android: su menú de ajustes trae
 * pistas de audio y subtítulos. Informa a Jellyfin: inicio, progreso cada
 * 10 s y al pausar, y detención al salir, al terminar o al desmontar.
 */
/** Petición de reproducción: la primera, el reintento o la conversión total tras un fallo. */
interface PlaybackRequest {
    token: number;
    forceTranscode: boolean;
    /** Posición desde la que seguir (reintento); sin ella, la guardada en Jellyfin. */
    startSeconds?: number;
}

export function PlayerScreen({ session, itemId, onClose }: Props) {
    const [playback, setPlayback] = useState<NativePlayback | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [request, setRequest] = useState<PlaybackRequest>({ token: 0, forceTranscode: false });
    const [showInfo, setShowInfo] = useState(true);

    const player = useVideoPlayer(null, (p) => {
        p.timeUpdateEventInterval = 10;
        p.keepScreenOnWhilePlaying = true;
    });

    const { status } = useEvent(player, 'statusChange', { status: player.status });

    const playbackRef = useRef<NativePlayback | null>(null);
    const startedRef = useRef(false);
    const stoppedRef = useRef(false);
    const positionRef = useRef(0);

    // Pedir la sesión de reproducción y cargarla en el reproductor.
    useEffect(() => {
        let cancelled = false;

        startedRef.current = false;
        stoppedRef.current = false;

        getPlayback(session, itemId, { forceTranscode: request.forceTranscode, startSeconds: request.startSeconds })
            .then((result) => {
                if (cancelled) return;

                playbackRef.current = result;
                setPlayback(result);

                return player.replaceAsync({
                    uri: result.url,
                    headers: result.headers,
                    contentType: result.isHls ? 'hls' : 'auto',
                    metadata: { title: result.title },
                });
            })
            .catch((err: unknown) => {
                if (cancelled) return;

                setError(
                    classifyError(err) === 'network'
                        ? 'No se pudo conectar con el servidor.'
                        : 'Jellyfin no pudo preparar la reproducción.'
                );
            });

        return () => {
            cancelled = true;
        };
    }, [session, itemId, player, request]);

    // Información de la prueba (método de reproducción) unos segundos.
    useEffect(() => {
        if (!playback) return;

        const timer = setTimeout(() => setShowInfo(false), 8000);

        return () => clearTimeout(timer);
    }, [playback]);

    const readPosition = useCallback(() => {
        try {
            positionRef.current = player.currentTime;
        } catch {
            // El reproductor ya se liberó: se usa la última posición conocida.
        }

        return positionRef.current;
    }, [player]);

    const stop = useCallback(() => {
        const current = playbackRef.current;

        if (!current || !startedRef.current || stoppedRef.current) return;

        stoppedRef.current = true;
        reportStopped(session, { playback: current, positionSeconds: readPosition() }).catch(ignore);
    }, [session, readPosition]);

    const close = useCallback(() => {
        stop();
        onClose();
    }, [stop, onClose]);

    useEventListener(player, 'statusChange', ({ status: next, error: playerError }) => {
        const current = playbackRef.current;

        if (next === 'readyToPlay' && current && !startedRef.current) {
            startedRef.current = true;

            if (current.startSeconds > 0) {
                player.currentTime = current.startSeconds;
            }

            positionRef.current = current.startSeconds;
            player.play();
            reportStart(session, { playback: current, positionSeconds: current.startSeconds }).catch(ignore);
        }

        if (next === 'error') {
            // Formato que el aparato no puede reproducir tal cual: pedir la
            // conversión total en el servidor una vez, desde la misma posición
            // (como la web, V4.2b). Si también falla, mostrar el error.
            if (current && !current.forcedTranscode && current.method !== PlayMethod.Transcode) {
                const position = startedRef.current ? readPosition() : current.startSeconds;

                stop();
                setPlayback(null);
                setShowInfo(true);
                setRequest((previous) => ({ token: previous.token + 1, forceTranscode: true, startSeconds: position }));
                return;
            }

            setError(playerError?.message ? `El reproductor falló: ${playerError.message}` : 'El reproductor falló.');
        }
    });

    useEventListener(player, 'timeUpdate', ({ currentTime }) => {
        positionRef.current = currentTime;

        const current = playbackRef.current;

        if (current && startedRef.current && !stoppedRef.current) {
            reportProgress(session, {
                playback: current,
                positionSeconds: currentTime,
                isPaused: !player.playing,
            }).catch(ignore);
        }
    });

    useEventListener(player, 'playingChange', ({ isPlaying }) => {
        const current = playbackRef.current;

        if (current && startedRef.current && !stoppedRef.current) {
            reportProgress(session, {
                playback: current,
                positionSeconds: readPosition(),
                isPaused: !isPlaying,
            }).catch(ignore);
        }
    });

    // Sin fuente (mientras se pide la sesión a Jellyfin) ExoPlayer da la lista
    // vacía por terminada y emite playToEnd: solo cuenta si ya empezó.
    useEventListener(player, 'playToEnd', () => {
        if (startedRef.current) close();
    });

    // Atrás (móvil y mando): detener e informar antes de salir.
    useEffect(() => {
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            close();
            return true;
        });

        return () => subscription.remove();
    }, [close]);

    // A segundo plano (botón Inicio, otra app): pausar e informar la posición.
    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'background' && startedRef.current && !stoppedRef.current) {
                player.pause();
            }
        });

        return () => subscription.remove();
    }, [player]);

    // Al desmontar por cualquier otro motivo, informar la detención.
    useEffect(() => stop, [stop]);

    // Reintentar desde donde iba, con el mismo modo (directo o conversión forzada).
    const retry = () => {
        const position = positionRef.current;

        setError(null);
        setPlayback(null);
        setShowInfo(true);
        setRequest((previous) => ({
            token: previous.token + 1,
            forceTranscode: previous.forceTranscode,
            startSeconds: position > 0 ? position : previous.startSeconds,
        }));
    };

    return (
        <View style={styles.container}>
            <StatusBar hidden />

            <VideoView
                player={player}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                nativeControls
                buttonOptions={{
                    showSettings: true,
                    showSubtitles: true,
                    showSeekForward: true,
                    showSeekBackward: true,
                }}
            />

            {!error && (!playback || status === 'loading') && (
                <ActivityIndicator size="large" color="#fff" style={styles.loading} pointerEvents="none" />
            )}

            {showInfo && playback && !error && (
                <View style={styles.info} pointerEvents="none">
                    <Text style={styles.infoTitle} numberOfLines={1}>
                        {playback.title}
                    </Text>
                    <Text style={styles.infoMethod}>
                        {METHOD_LABEL[playback.method] ?? playback.method}
                        {playback.forcedTranscode ? ' (la reproducción directa falló)' : ''}
                    </Text>
                    {playback.transcodeReasons.length > 0 && (
                        <Text style={styles.infoMethod}>Motivo: {playback.transcodeReasons.join(', ')}</Text>
                    )}
                </View>
            )}

            {error && (
                <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                    <View style={styles.errorActions}>
                        <Pressable
                            onPress={retry}
                            hasTVPreferredFocus
                            style={({ focused, pressed }) => [styles.button, (focused || pressed) && styles.buttonFocused]}
                        >
                            <Text style={styles.buttonText}>Reintentar</Text>
                        </Pressable>
                        <Pressable
                            onPress={close}
                            style={({ focused, pressed }) => [styles.button, (focused || pressed) && styles.buttonFocused]}
                        >
                            <Text style={styles.buttonText}>Volver</Text>
                        </Pressable>
                    </View>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    loading: {
        ...StyleSheet.absoluteFill,
    },
    info: {
        position: 'absolute',
        top: 24,
        left: 24,
        right: 24,
        gap: 2,
    },
    infoTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        textShadowColor: '#000',
        textShadowRadius: 6,
    },
    infoMethod: {
        color: '#d4d4d8',
        fontSize: 13,
        textShadowColor: '#000',
        textShadowRadius: 6,
    },
    errorBox: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(0,0,0,0.85)',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 24,
    },
    errorText: {
        color: '#fff',
        fontSize: 16,
        textAlign: 'center',
    },
    errorActions: {
        flexDirection: 'row',
        gap: 12,
    },
    button: {
        backgroundColor: '#27272a',
        borderColor: 'transparent',
        borderWidth: 3,
        borderRadius: 8,
        paddingHorizontal: 18,
        paddingVertical: 10,
    },
    buttonFocused: {
        borderColor: '#fff',
    },
    buttonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
});
