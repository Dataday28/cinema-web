import Ionicons from '@expo/vector-icons/Ionicons';
import { pickAudioTrack, pickSubtitleTrack } from '@jellyfin-cinema/core/jellyfin/trackPreferences';
import { getMediaSegments } from '@jellyfin-cinema/core/jellyfin/segments';
import { getNextEpisode } from '@jellyfin-cinema/core/jellyfin/series';
import { findPlayerTrackPosition } from '@jellyfin-cinema/core/jellyfin/tracks';
import type { Episode } from '@jellyfin-cinema/core/types/media';
import type { AudioTrack, MediaSegment, SubtitleTrack } from '@jellyfin-cinema/core/types/playback';
import {
    getActiveSkipSegment,
    getNextEpisodeTiming,
    getSkipTarget,
} from '@jellyfin-cinema/core/utils/playbackTimeline';
import { PlayMethod } from '@jellyfin/sdk/lib/generated-client/models';
import { useEvent, useEventListener } from 'expo';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    AppState,
    BackHandler,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    useTVEventHandler,
    View,
} from 'react-native';

import { NextEpisodeCard } from '../components/NextEpisodeCard';
import { PlayerHeader } from '../components/PlayerHeader';
import { TrackMenu } from '../components/TrackMenu';
import { useLandscapeLock } from '../hooks/useLandscapeLock';
import { classifyError } from '../jellyfin/client';
import { getPlayback, reportProgress, reportStart, reportStopped, type NativePlayback } from '../jellyfin/playback';
import type { StoredSession } from '../jellyfin/session';
import { getSeriesTrackPreference, saveSeriesTrackPreference } from '../jellyfin/trackPreferences';

interface Props {
    session: StoredSession;
    itemId: string;
    onClose: () => void;
    /** Abrir otro episodio en lugar de este (siguiente episodio). */
    onPlayNext: (itemId: string) => void;
}

/** Segundos que la cabecera sigue visible tras el último toque o tecla. */
const HEADER_SECONDS = 5;

/** Informe de progreso a Jellyfin cada 10 s (la posición se lee cada segundo para "Saltar intro"). */
const PROGRESS_REPORT_SECONDS = 10;

const SKIP_LABEL: Record<string, string> = {
    Intro: 'Saltar intro',
    Recap: 'Saltar resumen',
};

const METHOD_LABEL: Record<string, string> = {
    DirectPlay: 'Reproducción directa',
    DirectStream: 'Transmisión directa (audio convertido)',
    Transcode: 'Conversión en el servidor',
};

/** Los informes de progreso fallidos no deben interrumpir la reproducción. */
const ignore = () => {};

/** Petición de reproducción: la primera, un reintento, la conversión total tras un fallo o un cambio de pista. */
interface PlaybackRequest {
    token: number;
    forceTranscode: boolean;
    /** Posición desde la que seguir; sin ella, la guardada en Jellyfin. */
    startSeconds?: number;
    audioIndex?: number;
    /** null = subtítulos desactivados; undefined = el predeterminado. */
    subtitleIndex?: number | null;
    mediaSourceId?: string;
    /** Solo la primera carga aplica el idioma recordado de la serie (como la web, V4.3b). */
    applyPreference: boolean;
}

/**
 * Reproductor (expo-video / ExoPlayer). Informa a Jellyfin: inicio, progreso
 * cada 10 s y al pausar, y detención al salir, al terminar o al desmontar.
 * V12.4: perfil según el aparato, conversión total si falla lo directo y menú
 * propio de audio y subtítulos con preferencias por serie.
 */
export function PlayerScreen({ session, itemId, onClose, onPlayNext }: Props) {
    const [playback, setPlayback] = useState<NativePlayback | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [request, setRequest] = useState<PlaybackRequest>({ token: 0, forceTranscode: false, applyPreference: true });
    // Cabecera (salir, título, pistas): visible al empezar y con cada toque o tecla del mando.
    const [headerVisible, setHeaderVisible] = useState(true);
    const [headerToken, setHeaderToken] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    // V12.4c: posición para "Saltar intro" y "Siguiente episodio".
    const [time, setTime] = useState({ current: 0, duration: 0 });
    const [segments, setSegments] = useState<MediaSegment[]>([]);
    const [nextEpisode, setNextEpisode] = useState<Episode | null>(null);
    const [nextDismissed, setNextDismissed] = useState(false);

    // Móvil: horizontal mientras se reproduce.
    useLandscapeLock();

    const player = useVideoPlayer(null, (p) => {
        p.timeUpdateEventInterval = 1;
        p.keepScreenOnWhilePlaying = true;
    });

    const { status } = useEvent(player, 'statusChange', { status: player.status });

    const playbackRef = useRef<NativePlayback | null>(null);
    const startedRef = useRef(false);
    const stoppedRef = useRef(false);
    const positionRef = useRef(0);
    const lastReportRef = useRef(0);
    const advancingRef = useRef(false);

    // Segmentos (Intro Skipper): sin ellos, todo funciona igual.
    useEffect(() => {
        let cancelled = false;

        getMediaSegments(itemId, session.accessToken)
            .then((result) => {
                if (!cancelled) setSegments(result);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [itemId, session.accessToken]);

    // Siguiente episodio (solo episodios: la serie llega con la sesión de reproducción).
    const seriesId = playback?.seriesId;

    useEffect(() => {
        if (!seriesId) return;

        let cancelled = false;

        getNextEpisode(seriesId, itemId, session)
            .then((episode) => {
                if (!cancelled) setNextEpisode(episode);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [seriesId, itemId, session]);

    // Pedir la sesión de reproducción y cargarla en el reproductor.
    useEffect(() => {
        let cancelled = false;

        startedRef.current = false;
        stoppedRef.current = false;

        (async () => {
            const options = {
                forceTranscode: request.forceTranscode,
                startSeconds: request.startSeconds,
                audioStreamIndex: request.audioIndex,
                subtitleStreamIndex: request.subtitleIndex,
                mediaSourceId: request.mediaSourceId,
            };
            let result = await getPlayback(session, itemId, options);

            // Episodio: aplicar el idioma de audio/subtítulos elegido antes en la serie.
            if (request.applyPreference && result.seriesId) {
                const preference = await getSeriesTrackPreference(result.seriesId);
                const audio = pickAudioTrack(result.audioTracks, preference);
                const subtitle =
                    preference?.subtitleLanguage === null ? null : pickSubtitleTrack(result.subtitleTracks, preference);
                const audioChanges = audio !== undefined && audio !== result.selectedAudioIndex;
                const subtitleChanges =
                    subtitle !== undefined && (subtitle ?? undefined) !== result.selectedSubtitleIndex;

                if (audioChanges || subtitleChanges) {
                    result = await getPlayback(session, itemId, {
                        ...options,
                        startSeconds: result.startSeconds,
                        mediaSourceId: result.mediaSourceId,
                        audioStreamIndex: audio ?? result.selectedAudioIndex,
                        subtitleStreamIndex: subtitle === undefined ? (result.selectedSubtitleIndex ?? null) : subtitle,
                    });
                }
            }

            return result;
        })()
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

    const showHeader = useCallback(() => {
        setHeaderVisible(true);
        setHeaderToken((token) => token + 1);
    }, []);

    // Se oculta tras unos segundos sin tocar nada (no con el menú de pistas abierto).
    useEffect(() => {
        if (!headerVisible || menuOpen) return;

        const timer = setTimeout(() => setHeaderVisible(false), HEADER_SECONDS * 1000);

        return () => clearTimeout(timer);
    }, [headerVisible, headerToken, menuOpen]);

    /**
     * Cerrar el menú de pistas. En la TV también se oculta la cabecera: el foco
     * vuelve al vídeo y el mando sigue controlando la reproducción (si no, se
     * quedaba en el botón de pistas sin poder volver a los controles).
     */
    const closeMenu = useCallback(() => {
        setMenuOpen(false);

        if (Platform.isTV) setHeaderVisible(false);
    }, []);

    // TV: cualquier tecla del mando la muestra (como los controles nativos).
    useTVEventHandler(
        useCallback(
            (event: { eventType: string }) => {
                if (event.eventType !== 'blur' && event.eventType !== 'focus') showHeader();
            },
            [showHeader]
        )
    );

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

    /**
     * Activa en el reproductor las pistas elegidas. En reproducción directa el
     * archivo trae todas: se eligen por posición (el orden de Jellyfin y el de
     * ExoPlayer es el del archivo). Con conversión llega solo la elegida.
     */
    const applyTracksInPlayer = useCallback(() => {
        const current = playbackRef.current;

        if (!current) return;

        try {
            const playerSubtitles = player.availableSubtitleTracks;

            if (current.method === PlayMethod.DirectPlay) {
                const playerAudio = player.availableAudioTracks;
                const audio = playerAudio[findPlayerTrackPosition(current.audioTracks, current.selectedAudioIndex, playerAudio)];

                if (audio) player.audioTrack = audio;

                // El archivo trae sus subtítulos internos (los externos van aparte).
                const embedded = current.subtitleTracks.filter((track) => !track.isExternal);

                player.subtitleTrack =
                    playerSubtitles[findPlayerTrackPosition(embedded, current.selectedSubtitleIndex, playerSubtitles)] ?? null;
            } else {
                // Con conversión, Jellyfin mete en la lista HLS todos los subtítulos de
                // texto (no solo el elegido): hay que buscar el elegido entre ellos.
                const inManifest = current.subtitleTracks.filter((track) => track.deliveryMethod === 'Hls');

                player.subtitleTrack =
                    playerSubtitles[findPlayerTrackPosition(inManifest, current.selectedSubtitleIndex, playerSubtitles)] ??
                    null;
            }
        } catch {
            // Reproductor liberado o pistas aún no disponibles: se reintenta con el siguiente evento.
        }
    }, [player]);

    useEventListener(player, 'statusChange', ({ status: next, error: playerError }) => {
        const current = playbackRef.current;

        if (next === 'readyToPlay' && current && !startedRef.current) {
            startedRef.current = true;

            if (current.startSeconds > 0) {
                player.currentTime = current.startSeconds;
            }

            positionRef.current = current.startSeconds;
            lastReportRef.current = current.startSeconds;
            applyTracksInPlayer();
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
                showHeader();
                setRequest((previous) => ({
                    ...previous,
                    token: previous.token + 1,
                    forceTranscode: true,
                    startSeconds: position,
                    applyPreference: false,
                }));
                return;
            }

            setError(playerError?.message ? `El reproductor falló: ${playerError.message}` : 'El reproductor falló.');
        }
    });

    // Las pistas del reproductor pueden llegar después de "listo para reproducir".
    useEventListener(player, 'availableAudioTracksChange', applyTracksInPlayer);
    useEventListener(player, 'availableSubtitleTracksChange', applyTracksInPlayer);

    useEventListener(player, 'timeUpdate', ({ currentTime }) => {
        positionRef.current = currentTime;

        const current = playbackRef.current;

        if (!current || !startedRef.current || stoppedRef.current) return;

        let duration = 0;

        try {
            duration = player.duration;
        } catch {
            // Reproductor liberado.
        }

        setTime({ current: Math.floor(currentTime), duration });

        if (Math.abs(currentTime - lastReportRef.current) >= PROGRESS_REPORT_SECONDS) {
            lastReportRef.current = currentTime;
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

    /** Pasar al siguiente episodio (botón, fin de los créditos o fin del vídeo). */
    const goToNextEpisode = useCallback(() => {
        if (!nextEpisode || advancingRef.current) return;

        advancingRef.current = true;
        stop();
        player.pause();
        onPlayNext(nextEpisode.id);
    }, [nextEpisode, stop, player, onPlayNext]);

    // Sin fuente (mientras se pide la sesión a Jellyfin) ExoPlayer da la lista
    // vacía por terminada y emite playToEnd: solo cuenta si ya empezó.
    useEventListener(player, 'playToEnd', () => {
        if (!startedRef.current) return;

        if (nextEpisode && !nextDismissed) {
            goToNextEpisode();
        } else {
            close();
        }
    });

    // Saltar intro / resumen y tarjeta del siguiente episodio (lógica compartida con la web).
    // La duración solo se conoce después de empezar (timeUpdate).
    const isPlayingNow = !!playback && !error && time.duration > 0;
    const activeSkipSegment = isPlayingNow ? getActiveSkipSegment(segments, time.current) : undefined;
    const { cardStart, autoAdvanceAt } = getNextEpisodeTiming(segments, time.duration);
    const showNextCard = isPlayingNow && nextEpisode !== null && !nextDismissed && time.current >= cardStart;
    const secondsUntilNext = Math.min(autoAdvanceAt, time.duration) - time.current;

    // Con créditos marcados se pasa al siguiente antes del final (a los 30 s de créditos).
    useEffect(() => {
        if (showNextCard && autoAdvanceAt < time.duration && time.current >= autoAdvanceAt) {
            goToNextEpisode();
        }
    }, [showNextCard, autoAdvanceAt, time, goToNextEpisode]);

    const skipSegment = () => {
        if (!activeSkipSegment) return;

        player.currentTime = getSkipTarget(activeSkipSegment, time.duration);
    };

    // Atrás (móvil y mando): detener e informar antes de salir. Con el menú de
    // pistas abierto, el propio menú (Modal) cierra con Atrás.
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

    /** Pedir de nuevo la sesión con otras pistas y seguir desde la misma posición. */
    const reloadWithTracks = (audioIndex: number | undefined, subtitleIndex: number | null) => {
        const current = playbackRef.current;

        if (!current) return;

        const position = startedRef.current ? readPosition() : current.startSeconds;

        stop();
        setPlayback(null);
        setRequest((previous) => ({
            token: previous.token + 1,
            forceTranscode: previous.forceTranscode,
            startSeconds: position,
            audioIndex,
            subtitleIndex,
            mediaSourceId: current.mediaSourceId,
            applyPreference: false,
        }));
    };

    /** Actualiza las pistas elegidas sin recargar (reproducción directa). */
    const updateSelection = (changes: Pick<NativePlayback, 'selectedAudioIndex' | 'selectedSubtitleIndex'>) => {
        const current = playbackRef.current;

        if (!current) return;

        const next = { ...current, ...changes };

        playbackRef.current = next;
        setPlayback(next);
        applyTracksInPlayer();
    };

    const handleSelectAudio = (track: AudioTrack) => {
        const current = playbackRef.current;

        closeMenu();

        if (!current || track.index === current.selectedAudioIndex) return;

        if (current.seriesId && track.language) {
            saveSeriesTrackPreference(current.seriesId, { audioLanguage: track.language });
        }

        if (current.method === PlayMethod.DirectPlay) {
            updateSelection({ selectedAudioIndex: track.index, selectedSubtitleIndex: current.selectedSubtitleIndex });
        } else {
            reloadWithTracks(track.index, current.selectedSubtitleIndex ?? null);
        }
    };

    const handleSelectSubtitle = (track: SubtitleTrack | null) => {
        const current = playbackRef.current;

        closeMenu();

        if (!current || (track?.index ?? undefined) === current.selectedSubtitleIndex) return;

        if (current.seriesId) {
            saveSeriesTrackPreference(
                current.seriesId,
                track ? { subtitleLanguage: track.language ?? null, subtitleForced: track.isForced } : { subtitleLanguage: null }
            );
        }

        // Directo con un subtítulo del propio archivo (o desactivar): sin recargar.
        // Uno externo o con conversión: Jellyfin lo entrega o lo incrusta.
        if (current.method === PlayMethod.DirectPlay && (!track || !track.isExternal)) {
            updateSelection({ selectedAudioIndex: current.selectedAudioIndex, selectedSubtitleIndex: track?.index });
        } else {
            reloadWithTracks(current.selectedAudioIndex, track ? track.index : null);
        }
    };

    // Reintentar desde donde iba, con el mismo modo y las mismas pistas.
    const retry = () => {
        const position = positionRef.current;

        setError(null);
        setPlayback(null);
        showHeader();
        setRequest((previous) => ({
            ...previous,
            token: previous.token + 1,
            startSeconds: position > 0 ? position : previous.startSeconds,
            applyPreference: false,
        }));
    };

    const hasTracks = !!playback && (playback.audioTracks.length > 1 || playback.subtitleTracks.length > 0);

    const playbackDetails = playback
        ? [
              (METHOD_LABEL[playback.method] ?? playback.method) +
                  (playback.forcedTranscode ? ' (la reproducción directa falló)' : ''),
              playback.transcodeReasons.length > 0 ? `Motivo: ${playback.transcodeReasons.join(', ')}` : '',
          ]
              .filter(Boolean)
              .join(' · ')
        : undefined;

    return (
        // Cualquier toque (también sobre los controles nativos) muestra la cabecera.
        <View style={styles.container} onTouchStart={showHeader}>
            <StatusBar hidden />

            <VideoView
                player={player}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                nativeControls
                // Ya está a pantalla completa y en horizontal: sin el botón (giraba a vertical).
                fullscreenOptions={{ enable: false }}
                buttonOptions={{
                    // Audio y subtítulos van en el menú propio (todas las pistas del archivo).
                    showSettings: false,
                    showSubtitles: false,
                    showSeekForward: true,
                    showSeekBackward: true,
                }}
            />

            {!error && (!playback || status === 'loading') && (
                <ActivityIndicator size="large" color="#fff" style={styles.loading} pointerEvents="none" />
            )}

            {headerVisible && !error && (
                <PlayerHeader
                    title={playback?.title ?? ''}
                    details={playbackDetails}
                    showTracks={hasTracks}
                    onBack={close}
                    onOpenTracks={() => setMenuOpen(true)}
                />
            )}

            {activeSkipSegment && !showNextCard && (
                <Pressable
                    // La TV le da el foco al aparecer: Aceptar salta.
                    hasTVPreferredFocus
                    onPress={skipSegment}
                    accessibilityRole="button"
                    style={({ focused, pressed }) => [styles.skipButton, (focused || pressed) && styles.skipButtonFocused]}
                >
                    {({ focused, pressed }) => (
                        <>
                            <Text style={[styles.skipText, (focused || pressed) && styles.skipTextFocused]}>
                                {SKIP_LABEL[activeSkipSegment.kind] ?? 'Saltar'}
                            </Text>
                            <Ionicons
                                name="play-forward"
                                size={18}
                                color={focused || pressed ? '#000' : '#fff'}
                            />
                        </>
                    )}
                </Pressable>
            )}

            {showNextCard && nextEpisode && (
                <NextEpisodeCard
                    episode={nextEpisode}
                    secondsLeft={secondsUntilNext}
                    onPlayNow={goToNextEpisode}
                    onDismiss={() => setNextDismissed(true)}
                />
            )}

            {playback && (
                <TrackMenu
                    visible={menuOpen}
                    audioTracks={playback.audioTracks}
                    subtitleTracks={playback.subtitleTracks}
                    selectedAudioIndex={playback.selectedAudioIndex}
                    selectedSubtitleIndex={playback.selectedSubtitleIndex}
                    onSelectAudio={handleSelectAudio}
                    onSelectSubtitle={handleSelectSubtitle}
                    onClose={closeMenu}
                />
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
    skipButton: {
        position: 'absolute',
        right: 20,
        bottom: 90,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.5)',
        backgroundColor: 'rgba(0,0,0,0.7)',
    },
    skipButtonFocused: {
        backgroundColor: '#fff',
        borderColor: '#38bdf8',
    },
    skipText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    skipTextFocused: {
        color: '#000',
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
