import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { useAuth } from '../../context/AuthContext';
import { getPlaybackSession, getSubtitleBlobUrl } from '../../services/jellyfin/playback';
import type { PlaybackSession } from '@jellyfin-cinema/core/types/playback';
import { ticksToSeconds } from '@jellyfin-cinema/core/utils/time';
import {
    classifyJellyfinError,
    getJellyfinErrorMessage,
} from '@jellyfin-cinema/core/jellyfin/errors';
import {
    getSeriesTrackPreference,
    pickAudioTrack,
    pickSubtitleTrack,
    saveSeriesTrackPreference,
} from '../../utils/trackPreferences';
import { usePlaybackReporting } from '../../hooks/player/usePlaybackReporting';
import { useNextEpisode } from '../../hooks/player/useNextEpisode';
import { useMediaSegments } from '../../hooks/player/useMediaSegments';
import { NextEpisodeCard } from '../../components/player/NextEpisodeCard';
import { SkipSegmentButton } from '../../components/player/SkipSegmentButton';
import Hls from 'hls.js';
import { PlayerControls } from '../../components/player/PlayerControls';
import { useNavigate } from 'react-router-dom';
import { PlayerHeader } from '../../components/player/PlayerHeader';
import { PlayerStatusScreen } from '../../components/player/PlayerStatusScreen';
import type { MediaItem, SubtitleSize } from '@jellyfin-cinema/core/types/media';
import { usePlayback } from '../../context/PlaybackContext';
import { getSimilarItems } from '@jellyfin-cinema/core/jellyfin/library';
import { PlayerEndScreen } from '../../components/player/PlayerEndScreen';
import { SubtitleOverlay } from '../../components/player/SubtitleOverlay';
import { PlayerFeedback, type PlayerFeedbackType } from '../../components/player/PlayerFeedback';
import { getTrickplayTile } from '../../services/jellyfin/trickplay';
import { TouchPlaybackControls } from '../../components/player/TouchPlaybackControls';
import { DOUBLE_TAP_MS, getTapZone, isDoubleTap, type TapRecord } from '../../utils/touchGestures';
import { HOLD_SKIP_INTERVAL_MS, getHoldSkipSeconds, getRemoteAction } from '../../utils/tvRemote';
import { getArrowDirection } from '../../utils/spatialNavigation';
import { FOCUSABLE_SELECTOR, findSpatialTarget } from '../../utils/spatialFocus';
import { useTvMode } from '../../hooks/useTvMode';

interface WatchProps {
    itemId: string;
    onClose: () => void;
}

/** Segundos finales en los que aparece la tarjeta "Siguiente episodio". */
const NEXT_EPISODE_CARD_SECONDS = 20;

/**
 * Con segmento de créditos (Outro): segundos de créditos que se muestran
 * antes de pasar solo al siguiente episodio.
 */
const OUTRO_AUTO_ADVANCE_SECONDS = 30;

const NO_SUBTITLE_LINES: string[] = [];

/** Reintentos automáticos de hls.js antes de mostrar el error al usuario. */
const MAX_HLS_NETWORK_RETRIES = 3;
const MAX_HLS_MEDIA_RETRIES = 2;

let nativeHlsSupport: boolean | null = null;

function canPlayNativeHls(): boolean {
    nativeHlsSupport ??= document
        .createElement('video')
        .canPlayType('application/vnd.apple.mpegurl') !== '';

    return nativeHlsSupport;
}

function getMediaErrorMessage(code: number): string {
    switch (code) {
        case MediaError.MEDIA_ERR_NETWORK:
            return 'Se perdió la conexión con el servidor durante la reproducción.';
        case MediaError.MEDIA_ERR_DECODE:
            return 'El video no se pudo decodificar.';
        case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
            return 'Este navegador no puede reproducir este formato.';
        default:
            return 'Ocurrió un error durante la reproducción.';
    }
}


/** Pantalla completa del <video> en iPhone (no admite la de elementos). */
type WebkitVideoElement = HTMLVideoElement & {
    webkitEnterFullscreen?: () => void;
};

/** `lock` no está en todos los navegadores (ni siempre en los tipos del DOM). */
type LockableOrientation = {
    lock?: (orientation: 'landscape') => Promise<void>;
    unlock?: () => void;
};

function getScreenOrientation(): LockableOrientation | undefined {
    return typeof screen !== 'undefined' ? screen.orientation : undefined;
}

/**
 * En táctil, al entrar en pantalla completa con un video horizontal, intenta
 * girar a horizontal. Solo funciona donde el navegador lo permite (Chrome en
 * Android); nunca es obligatorio, los fallos se ignoran.
 */
function lockLandscapeIfTouch(video: HTMLVideoElement | null) {
    const isTouch = !window.matchMedia('(hover: hover)').matches;
    const isLandscapeVideo =
        !video || video.videoWidth === 0 || video.videoWidth >= video.videoHeight;

    if (!isTouch || !isLandscapeVideo) return;

    getScreenOrientation()?.lock?.('landscape').catch(() => undefined);
}

function unlockOrientation() {
    try {
        getScreenOrientation()?.unlock?.();
    } catch {
        // Sin bloqueo activo o no permitido: nada que hacer.
    }
}

export function Watch({
    itemId,
    onClose,
}: WatchProps) {

    const { session } = useAuth();
    const videoRef = useRef<HTMLVideoElement>(null);
    const [playback, setPlayback] = useState<PlaybackSession | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    /** Error al obtener la sesión de reproducción del servidor. */
    const [error, setError] = useState<string | null>(null);
    /** Error del propio video/HLS una vez cargada la sesión. */
    const [playbackError, setPlaybackError] = useState<string | null>(null);
    /** Incrementarlo vuelve a pedir la sesión al servidor (Reintentar). */
    const [reloadToken, setReloadToken] = useState(0);
    const [selectedAudioStreamIndex, setSelectedAudioStreamIndex] = useState<number | undefined>(undefined);
    const pendingSeekRef = useRef<number | null>(null);
    const [selectedSubtitleStreamIndex, setSelectedSubtitleStreamIndex] = useState<number | undefined>(undefined);
    const selectedSubtitleTrack =
        playback?.subtitleTracks.find(
            track =>
                track.index ===
                selectedSubtitleStreamIndex
        );

    /*
     * Subtítulo descargado, asociado a la pista y sesión que lo pidieron:
     * al cambiar de pista o sesión deja de usarse sin setState en el efecto
     * (V7.5). null mientras carga, sin subtítulos o si falla la descarga.
     */
    const [subtitleBlob, setSubtitleBlob] =
        useState<{ key: string; url: string | null } | null>(null);

    const subtitleDeliveryUrl = selectedSubtitleTrack?.deliveryUrl;

    const subtitleKey =
        subtitleDeliveryUrl && session
            ? `${subtitleDeliveryUrl}|${playback?.playSessionId ?? ''}`
            : null;

    const subtitleBlobUrl =
        subtitleBlob && subtitleBlob.key === subtitleKey
            ? subtitleBlob.url
            : null;

    const playerRef =
        useRef<HTMLDivElement>(
            null
        );

    const [
        isPlaying,
        setIsPlaying
    ] = useState(false);

    const [
        currentTime,
        setCurrentTime
    ] = useState(0);

    const [
        duration,
        setDuration
    ] = useState(0);

    const [
        volume,
        setVolume
    ] = useState(() => {
        const saved =
            localStorage.getItem(
                'player-volume'
            );

        if (saved === null) {
            return 1;
        }

        const parsed =
            Number(saved);

        if (
            !Number.isFinite(parsed)
        ) {
            return 1;
        }

        return Math.min(
            Math.max(parsed, 0),
            1
        );
    });

    const [
        isMuted,
        setIsMuted
    ] = useState(() => {
        return (
            localStorage.getItem(
                'player-muted'
            ) === 'true'
        );
    });

    const [
        controlsShown,
        setControlsVisible
    ] = useState(true);

    // En pausa los controles siempre se ven (antes un temporizador de
    // ocultación pendiente podía esconderlos con el video pausado). V7.5.
    // Táctil (V9.5): un toque en la pantalla oculta los controles también en
    // pausa; vuelven con otro toque o al pausar desde un botón.
    const [hiddenByTap, setHiddenByTap] = useState(false);

    const controlsVisible =
        !hiddenByTap && (controlsShown || !isPlaying);

    const controlsTimeoutRef =
        useRef<number | null>(null);

    const navigate =
        useNavigate();

    const {
        reportStart,
        reportPause,
        reportStopped,
    } = usePlaybackReporting({
        videoRef,
        playback,
        session,
    });

    /**
     * Salir del reproductor: reporta Stopped (sin bloquear la navegación)
     * y vuelve a la pantalla anterior; si no hay historial dentro de la app
     * (enlace directo a /watch), vuelve al inicio.
     */
    const handleClose = useCallback(() => {
        void reportStopped();

        const historyIndex =
            (window.history.state as { idx?: number } | null)?.idx ?? 0;

        if (historyIndex > 0) {
            navigate(-1);
        } else {
            onClose();
        }
    }, [navigate, onClose, reportStopped]);

    const formatError =
        playback?.isHls && !Hls.isSupported() && !canPlayNativeHls()
            ? 'Este navegador no puede reproducir este formato.'
            : null;

    const displayError =
        error ?? playbackError ?? formatError;

    /**
     * Pide una sesión nueva al servidor y retoma desde la posición actual.
     * El hook de reportes cierra la PlaySession anterior al cambiar `playback`.
     */
    const retryPlayback = () => {
        const video = videoRef.current;

        if (
            video &&
            Number.isFinite(video.currentTime) &&
            video.currentTime > 0
        ) {
            pendingSeekRef.current = video.currentTime;
        }

        setError(null);
        setPlaybackError(null);
        setReloadToken((token) => token + 1);
    };

    /**
     * V4.2b: episodio/película para el que se pidió conversión en el servidor
     * porque el navegador no pudo reproducir el original. Al cambiar de
     * itemId deja de aplicar solo (cada archivo se intenta primero directo).
     */
    const [transcodeFor, setTranscodeFor] =
        useState<string | null>(null);

    const forceTranscode =
        transcodeFor === itemId;

    /**
     * Si el fallo es de formato y aún no se convirtió, pide una sesión con
     * conversión conservando la posición. Devuelve false si no aplica
     * (ya se estaba convirtiendo): entonces se muestra el error.
     */
    const tryTranscodeFallback = (): boolean => {
        if (
            forceTranscode ||
            !playback ||
            playback.method === 'Transcode'
        ) {
            return false;
        }

        const video = videoRef.current;

        if (
            video &&
            Number.isFinite(video.currentTime) &&
            video.currentTime > 0
        ) {
            pendingSeekRef.current = video.currentTime;
        }

        console.warn(
            'Formato no compatible con el navegador: reintentando con conversión en el servidor.'
        );

        setPlaybackError(null);
        setTranscodeFor(itemId);
        return true;
    };

    const onHlsDecodeFailure = useEffectEvent(
        (): boolean => tryTranscodeFallback()
    );

    const [
        playerMenuOpen,
        setPlayerMenuOpen
    ] = useState(false);

    const [
        isFullscreen,
        setIsFullscreen
    ] = useState(false);

    const playerTitle =
        playback?.seriesName ??
        playback?.title;

    const playerSubtitle =
        playback?.seriesName
            ? [
                playback.seasonName,
                playback.episodeNumber !== undefined
                    ? `E${playback.episodeNumber}`
                    : undefined,
                playback.title,
            ]
                .filter(Boolean)
                .join(' · ')
            : undefined;

    const [
        subtitleSize,
        setSubtitleSize
    ] = useState<SubtitleSize>(() => {
        const saved =
            localStorage.getItem(
                'player-subtitle-size'
            );

        if (
            saved === 'small' ||
            saved === 'medium' ||
            saved === 'large'
        ) {
            return saved;
        }

        return 'medium';
    });

    const [
        subtitleLines,
        setSubtitleLines
    ] = useState<string[]>([]);

    // Sin subtítulo cargado no se muestran líneas (antes se vaciaban con
    // setState en el efecto; V7.5).
    const visibleSubtitleLines =
        subtitleBlobUrl
            ? subtitleLines
            : NO_SUBTITLE_LINES;

    const [
        subtitleTrackElement,
        setSubtitleTrackElement
    ] =
        useState<HTMLTrackElement | null>(
            null
        );

    const [
        playerFeedback,
        setPlayerFeedback
    ] = useState<PlayerFeedbackType | null>(
        null
    );

    const feedbackTimeoutRef =
        useRef<number | null>(null);

    const [
        isBuffering,
        setIsBuffering
    ] = useState(false);

    const videoClickTimeoutRef =
        useRef<number | null>(null);

    // Teclas multimedia del mando (V10.1): solo en modo TV, para no
    // duplicar lo que el navegador ya hace con las del teclado del PC.
    const { isTvMode } = useTvMode();

    // Gestos táctiles sobre el video (V9.5).
    const lastPointerTypeRef = useRef<string>('mouse');
    const lastTapRef = useRef<TapRecord | null>(null);
    // Mantener pulsada izquierda/derecha con el mando (V10.4).
    const holdSkipRef = useRef({ count: 0, lastAt: 0 });

    /*
     * Al pasar al siguiente episodio Watch NO se desmonta (así se conserva la
     * pantalla completa). Se reinicia aquí el estado propio del episodio
     * anterior; `playback` se mantiene hasta que llega la nueva sesión.
     * Patrón "ajustar estado cuando cambia una prop" de React.
     */
    const [stateItemId, setStateItemId] = useState(itemId);

    if (stateItemId !== itemId) {
        setStateItemId(itemId);
        setError(null);
        setPlaybackError(null);
        setSelectedAudioStreamIndex(undefined);
        setSelectedSubtitleStreamIndex(undefined);
        setSubtitleLines([]);
        setCurrentTime(0);
        setDuration(0);
    }

    const nextEpisode =
        useNextEpisode(playback, session);

    /** Episodio en el que el usuario ocultó la tarjeta (no auto-avanzar). */
    const [nextDismissedFor, setNextDismissedFor] =
        useState<string | null>(null);

    const isNextDismissed =
        nextDismissedFor === itemId;

    const secondsRemaining =
        duration > 0
            ? duration - currentTime
            : Infinity;

    /*
     * Segmentos de Jellyfin (Intro Skipper). Sin segmentos, todo funciona
     * como antes: sin botón "Saltar" y tarjeta en los últimos 20 s.
     */
    const segments =
        useMediaSegments(itemId, session);

    const isPlayingCurrentItem =
        !isLoading &&
        !displayError &&
        playback?.itemId === itemId;

    const activeSkipSegment =
        isPlayingCurrentItem
            ? segments.find((segment) =>
                segment.kind !== 'Outro' &&
                currentTime >= segment.start &&
                // Ocultar en el último segundo para no saltar "a nada".
                currentTime < segment.end - 1
            )
            : undefined;

    // Solo se usa un Outro que esté en la segunda mitad del episodio.
    const outroStart =
        segments.find((segment) =>
            segment.kind === 'Outro' &&
            duration > 0 &&
            segment.start > duration / 2 &&
            segment.start < duration
        )?.start;

    /*
     * Con créditos marcados: la tarjeta sale al empezar los créditos y se
     * pasa al siguiente episodio a los 30 s (o al final, si es antes).
     * Sin créditos: últimos 20 s y se pasa al terminar el video.
     */
    const autoAdvanceAt =
        outroStart !== undefined
            ? Math.min(
                outroStart + OUTRO_AUTO_ADVANCE_SECONDS,
                duration
            )
            : duration;

    const nextEpisodeCardStart =
        outroStart !== undefined
            ? Math.min(
                outroStart,
                duration - NEXT_EPISODE_CARD_SECONDS
            )
            : duration - NEXT_EPISODE_CARD_SECONDS;

    const secondsUntilNext =
        duration > 0
            ? Math.min(
                autoAdvanceAt - currentTime,
                secondsRemaining
            )
            : Infinity;

    const showNextEpisodeCard =
        nextEpisode !== null &&
        !isNextDismissed &&
        isPlayingCurrentItem &&
        currentTime > 0 &&
        duration > 0 &&
        currentTime >= nextEpisodeCardStart;

    // El avance al terminar el video lo hace handleEnded; aquí solo el
    // avance anticipado durante los créditos.
    const shouldAutoAdvance =
        showNextEpisodeCard &&
        autoAdvanceAt < duration &&
        currentTime >= autoAdvanceAt;

    const skipActiveSegment = () => {
        if (!activeSkipSegment) {
            return;
        }

        // No saltar más allá del final (dispararía "ended").
        const target =
            duration > 0
                ? Math.min(activeSkipSegment.end, duration - 1)
                : activeSkipSegment.end;

        handleSeek(target);
    };

    const goToNextEpisode = () => {
        if (!nextEpisode) {
            return;
        }

        // Reportar Stopped antes de que el evento pause llegue al hook.
        void reportStopped();
        videoRef.current?.pause();
        pendingSeekRef.current = null;

        // replace: "Volver" lleva a donde se abrió el primer episodio.
        navigate(
            `/watch/${encodeURIComponent(nextEpisode.id)}`,
            { replace: true }
        );
    };

    /*
     * V4.5: recomendaciones al terminar una película. Asociadas al itemId
     * para que desaparezcan solas al reproducir otro título.
     */
    const { playItem, resolvingItemId } = usePlayback();

    const [endScreen, setEndScreen] =
        useState<{ itemId: string; items: MediaItem[] } | null>(null);

    const isEndScreenVisible =
        endScreen?.itemId === itemId;

    const mountedRef = useRef(false);

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
        };
    }, []);

    const replayFromStart = () => {
        setEndScreen(null);
        // Sesión nueva: la anterior ya se reportó como Stopped.
        pendingSeekRef.current = 0;
        setReloadToken((token) => token + 1);
    };

    const playRecommendation = (item: MediaItem) => {
        // replace: "Volver" sigue llevando a donde se abrió la película.
        void playItem(item, { replace: true });
    };

    /** Evita disparar el avance dos veces mientras llega el nuevo itemId. */
    const autoAdvancedForRef =
        useRef<string | null>(null);

    const onAutoAdvance = useEffectEvent(() => {
        if (autoAdvancedForRef.current === itemId) {
            return;
        }

        autoAdvancedForRef.current = itemId;
        goToNextEpisode();
    });

    useEffect(() => {
        if (shouldAutoAdvance) {
            onAutoAdvance();
        }
    }, [shouldAutoAdvance]);

    const trickplayCacheRef =
        useRef<
            Map<number, string>
        >(
            new Map()
        );

    // Valores primitivos como dependencias (V7.5: el compilador de React no
    // podía conservar la memoización con `playback?.x`).
    const accessToken = session?.accessToken;
    const mediaSourceId = playback?.mediaSourceId;
    const trickplayWidth = playback?.trickplay?.width;

    const handleGetTrickplayImage =
        useCallback(
            async (
                tileIndex: number
            ): Promise<string> => {
                const cached =
                    trickplayCacheRef.current
                        .get(tileIndex);

                if (cached) {
                    return cached;
                }

                if (
                    !trickplayWidth ||
                    !mediaSourceId
                ) {
                    throw new Error(
                        'Trickplay no disponible'
                    );
                }

                const blob =
                    await getTrickplayTile(
                        itemId,
                        accessToken ?? '',
                        mediaSourceId,
                        trickplayWidth,
                        tileIndex
                    );

                const url =
                    URL.createObjectURL(
                        blob
                    );

                trickplayCacheRef.current
                    .set(
                        tileIndex,
                        url
                    );

                return url;
            },
            [
                itemId,
                accessToken,
                mediaSourceId,
                trickplayWidth,
            ]
        );

    const handleTimeUpdate = () => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        setCurrentTime(
            video.currentTime
        );
    };

    const handleDurationChange = () => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        setDuration(
            video.duration || 0
        );
    };

    const handleLoadedMetadata = () => {
        const video =
            videoRef.current;

        if (!video || !playback) {
            return;
        }

        if (
            pendingSeekRef.current !== null
        ) {
            video.currentTime =
                pendingSeekRef.current;

            pendingSeekRef.current =
                null;

            return;
        }

        const startSeconds =
            ticksToSeconds(
                playback
                    .startPositionTicks
            );

        if (
            startSeconds <= 0 ||
            startSeconds >=
            video.duration - 10
        ) {
            return;
        }

        video.currentTime =
            startSeconds;
    };

    const handlePlayPause = () => {
        const video = videoRef.current;

        if (!video) {
            return;
        }

        if (video.paused) {
            void video.play();

            showPlayerFeedback(
                'play'
            );
        } else {
            video.pause();

            showPlayerFeedback(
                'pause'
            );
        }
    };

    const handleSeek = (
        time: number
    ) => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        video.currentTime =
            time;

        setCurrentTime(
            time
        );
    };

    const handleVolumeChange = (
        value: number
    ) => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        video.volume =
            value;

        video.muted =
            false;

        setVolume(value);
        setIsMuted(false);

        localStorage.setItem(
            'player-volume',
            String(value)
        );

        localStorage.setItem(
            'player-muted',
            'false'
        );
    };

    const handleMuteToggle = () => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        const nextMuted =
            !video.muted;

        video.muted =
            nextMuted;

        setIsMuted(
            nextMuted
        );

        localStorage.setItem(
            'player-muted',
            String(nextMuted)
        );
    };

    const handleFullscreen = async () => {
        const player = playerRef.current;

        if (!player) {
            return;
        }

        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
                return;
            }

            if (typeof player.requestFullscreen === 'function') {
                await player.requestFullscreen();
                lockLandscapeIfTouch(videoRef.current);
                return;
            }

            // iPhone: solo el <video> puede ir a pantalla completa (con sus
            // controles nativos).
            (videoRef.current as WebkitVideoElement | null)
                ?.webkitEnterFullscreen?.();
        } catch {
            // El navegador lo rechazó (p. ej. sin gesto del usuario): se
            // queda como estaba.
        }
    };

    /**
     * Muestra los controles y, si se está reproduciendo, programa su
     * ocultación. `playing` permite indicarlo desde el evento `play`, antes
     * de que `isPlaying` se actualice.
     */
    const showControls = (
        playing: boolean = isPlaying
    ) => {
        setControlsVisible(true);
        setHiddenByTap(false);

        if (
            controlsTimeoutRef.current !== null
        ) {
            window.clearTimeout(
                controlsTimeoutRef.current
            );
        }

        if (
            playing &&
            !playerMenuOpen
        ) {
            controlsTimeoutRef.current =
                window.setTimeout(() => {
                    setControlsVisible(
                        false
                    );
                }, 3000);
        }
    };

    const handleSkip = (
        seconds: number
    ) => {
        const video = videoRef.current;

        if (!video) {
            return;
        }

        const nextTime =
            Math.min(
                Math.max(
                    video.currentTime + seconds,
                    0
                ),
                video.duration || Infinity
            );

        video.currentTime = nextTime;

        setCurrentTime(nextTime);

        showPlayerFeedback(
            seconds < 0
                ? 'backward'
                : 'forward'
        );

        showControls();
    };
    const handleSubtitleSizeChange = (
        size: SubtitleSize
    ) => {
        setSubtitleSize(
            size
        );

        localStorage.setItem(
            'player-subtitle-size',
            size
        );
    };

    const showPlayerFeedback = (
        type: PlayerFeedbackType
    ) => {
        setPlayerFeedback(type);

        if (feedbackTimeoutRef.current !== null) {
            window.clearTimeout(
                feedbackTimeoutRef.current
            );
        }

        feedbackTimeoutRef.current =
            window.setTimeout(() => {
                setPlayerFeedback(null);
            }, 500);
    };

    const hideControls = () => {
        if (controlsTimeoutRef.current !== null) {
            window.clearTimeout(controlsTimeoutRef.current);
            controlsTimeoutRef.current = null;
        }

        setControlsVisible(false);
    };

    const cancelPendingTap = () => {
        if (videoClickTimeoutRef.current !== null) {
            window.clearTimeout(videoClickTimeoutRef.current);
            videoClickTimeoutRef.current = null;
        }
    };

    /**
     * Táctil (V9.5): un toque en cualquier zona libre de la pantalla (video
     * o degradados de los controles) muestra u oculta los controles y cierra
     * el menú de pistas, también en pausa; no pausa. Doble toque a la
     * izquierda/derecha salta −10/+10 s (seguir tocando encadena saltos) y en
     * el centro cambia la pantalla completa. Botones, barra y paneles no
     * cuentan como toque en la pantalla.
     */
    const handlePlayerPointerUp = (
        event: React.PointerEvent<HTMLDivElement>
    ) => {
        if (
            event.pointerType !== 'touch' ||
            displayError ||
            isEndScreenVisible
        ) {
            return;
        }

        const target = event.target;

        if (
            target instanceof Element &&
            target.closest('button, a, input, select, textarea, [data-player-panel]')
        ) {
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const tap: TapRecord = {
            time: event.timeStamp,
            zone: getTapZone(event.clientX - rect.left, rect.width),
        };

        if (isDoubleTap(lastTapRef.current, tap)) {
            cancelPendingTap();

            if (tap.zone === 'center') {
                lastTapRef.current = null;
                void handleFullscreen();
            } else {
                lastTapRef.current = tap;
                handleSkip(tap.zone === 'left' ? -10 : 10);
            }

            return;
        }

        lastTapRef.current = tap;

        // Se decide con el estado del momento del toque y se aplica tras el
        // margen del doble toque (si llega un segundo toque, se cancela).
        const shouldHide = controlsVisible;

        cancelPendingTap();
        videoClickTimeoutRef.current = window.setTimeout(() => {
            videoClickTimeoutRef.current = null;

            if (shouldHide) {
                hideControls();
                setHiddenByTap(true);
            } else {
                showControls();
            }
        }, DOUBLE_TAP_MS);
    };

    const handleVideoClick = () => {
        // Los toques se gestionan en `handleVideoPointerUp`; el navegador
        // también emite `click` después y no debe pausar.
        if (lastPointerTypeRef.current === 'touch') {
            return;
        }

        if (
            videoClickTimeoutRef.current !==
            null
        ) {
            window.clearTimeout(
                videoClickTimeoutRef.current
            );
        }

        videoClickTimeoutRef.current =
            window.setTimeout(() => {
                handlePlayPause();

                videoClickTimeoutRef.current =
                    null;
            }, 220);
    };

    const handleVideoDoubleClick = () => {
        if (lastPointerTypeRef.current === 'touch') {
            return;
        }

        if (
            videoClickTimeoutRef.current !==
            null
        ) {
            window.clearTimeout(
                videoClickTimeoutRef.current
            );

            videoClickTimeoutRef.current =
                null;
        }

        void handleFullscreen();
    };

    useEffect(() => {
        return () => {
            if (
                feedbackTimeoutRef.current !==
                null
            ) {
                window.clearTimeout(
                    feedbackTimeoutRef.current
                );
            }

            if (
                videoClickTimeoutRef.current !==
                null
            ) {
                window.clearTimeout(
                    videoClickTimeoutRef.current
                );
            }

            if (
                controlsTimeoutRef.current !==
                null
            ) {
                window.clearTimeout(
                    controlsTimeoutRef.current
                );
            }
        };
    }, []);
    

    useEffect(() => {
        const previousOverflow =
            document.body.style.overflow;

        document.body.style.overflow =
            'hidden';

        return () => {
            document.body.style.overflow =
                previousOverflow;
        };
    }, []);

    useEffect(() => {
        return () => {
            if (
                controlsTimeoutRef.current !==
                null
            ) {
                window.clearTimeout(
                    controlsTimeoutRef.current
                );
            }
        };
    }, []);

    // Al cambiar de audio se pide la sesión para la misma fuente. Se lee sin
    // ser dependencia: si lo fuera, cada sesión nueva volvería a cargar (bucle).
    const getCurrentMediaSourceId = useEffectEvent(
        () => playback?.mediaSourceId
    );

    useEffect(() => {

        if (!session) {
            return;
        }

        let cancelled = false;

        const load = async () => {

            setIsLoading(true);
            setError(null);

            try {

                let result = await getPlaybackSession(
                    itemId,
                    {
                        accessToken:
                            session.accessToken,

                        userId:
                            session.userId,

                        audioStreamIndex:
                            selectedAudioStreamIndex,


                        mediaSourceId:
                            selectedAudioStreamIndex !== undefined
                                ? getCurrentMediaSourceId()
                                : undefined,

                        forceTranscode,
                    }
                );

                /*
                 * V4.3b: sin elección manual en este episodio, aplicar el
                 * idioma recordado para la serie. El audio requiere pedir
                 * otra sesión antes de empezar (la primera no se reproduce).
                 */
                let preferredSubtitleIndex: number | undefined;

                if (
                    selectedAudioStreamIndex === undefined &&
                    result.seriesId
                ) {
                    const preference =
                        getSeriesTrackPreference(result.seriesId);

                    const audioIndex =
                        pickAudioTrack(result.audioTracks, preference);

                    if (
                        !cancelled &&
                        audioIndex !== undefined &&
                        audioIndex !== result.selectedAudioStreamIndex
                    ) {
                        result = await getPlaybackSession(
                            itemId,
                            {
                                accessToken: session.accessToken,
                                userId: session.userId,
                                audioStreamIndex: audioIndex,
                                mediaSourceId: result.mediaSourceId,
                                forceTranscode,
                            }
                        );
                    }

                    preferredSubtitleIndex =
                        pickSubtitleTrack(result.subtitleTracks, preference);
                }

                if (!cancelled) {
                    setPlayback(result);
                    setPlaybackError(null);

                    if (preferredSubtitleIndex !== undefined) {
                        setSelectedSubtitleStreamIndex(preferredSubtitleIndex);
                    }
                }

            } catch (error) {

                console.error('Playback error:', error);

                if (!cancelled) {
                    const kind = classifyJellyfinError(error);

                    // Mensaje concreto (sin red, timeout, no existe…) salvo errores genéricos.
                    setError(
                        kind === 'unknown' || kind === 'server'
                            ? 'No se pudo iniciar la reproducción.'
                            : getJellyfinErrorMessage(kind)
                    );
                }

            } finally {

                if (!cancelled) {
                    setIsLoading(false);
                }

            }

        };

        load();

        return () => {
            cancelled = true;
        };

    }, [itemId, session, selectedAudioStreamIndex, reloadToken, forceTranscode]);

    useEffect(() => {

        const video = videoRef.current;

        if (!video || !playback) {
            return;
        }

        let hls: Hls | null = null;
        let networkRetries = 0;
        let mediaRetries = 0;

        const failPlayback = (message: string) => {
            hls?.destroy();
            hls = null;
            setIsBuffering(false);
            setPlaybackError(message);
        };

        if (playback.isHls) {

            if (Hls.isSupported()) {

                hls = new Hls();
                hls.loadSource(playback.streamUrl);
                hls.attachMedia(video);

                // Un fragmento cargado bien significa que la red se recuperó.
                hls.on(Hls.Events.FRAG_LOADED, () => {
                    networkRetries = 0;
                });

                hls.on(
                    Hls.Events.MANIFEST_PARSED,
                    () => {

                        video
                            .play()
                            .catch((error) => {

                                console.warn(
                                    'Autoplay bloqueado:',
                                    error
                                );

                            });

                    }
                );

                hls.on(
                    Hls.Events.ERROR,
                    (
                        _event,
                        data
                    ) => {

                        console.error(
                            'HLS error:',
                            data
                        );

                        if (!data.fatal) {
                            return;
                        }

                        switch (data.type) {

                            case Hls.ErrorTypes.NETWORK_ERROR:

                                if (networkRetries < MAX_HLS_NETWORK_RETRIES) {
                                    networkRetries += 1;

                                    console.warn(
                                        `Intentando recuperar HLS por error de red (${networkRetries}/${MAX_HLS_NETWORK_RETRIES})`
                                    );

                                    hls?.startLoad();
                                } else {
                                    failPlayback(
                                        'Se perdió la conexión con el servidor durante la reproducción.'
                                    );
                                }

                                break;

                            case Hls.ErrorTypes.MEDIA_ERROR:

                                if (mediaRetries < MAX_HLS_MEDIA_RETRIES) {
                                    console.warn(
                                        'Intentando recuperar HLS por error multimedia'
                                    );

                                    // Segundo intento: cambiar el códec de audio suele resolver
                                    // incompatibilidades del navegador.
                                    if (mediaRetries > 0) {
                                        hls?.swapAudioCodec();
                                    }

                                    mediaRetries += 1;
                                    hls?.recoverMediaError();
                                } else if (onHlsDecodeFailure()) {
                                    // Se pidió una sesión con conversión.
                                    hls?.destroy();
                                    hls = null;
                                } else {
                                    failPlayback(
                                        'El video no se pudo decodificar.'
                                    );
                                }

                                break;

                            default:

                                console.error(
                                    'Error HLS no recuperable'
                                );

                                failPlayback(
                                    'Ocurrió un error durante la reproducción.'
                                );

                                break;
                        }

                    }
                );


            } else if (
                video.canPlayType(
                    'application/vnd.apple.mpegurl'
                )
            ) {

                // Safari / HLS nativo
                video.src =
                    playback.streamUrl;

            }
            // Sin soporte HLS: `formatError` ya muestra el aviso en pantalla.

        } else {
            // Direct Play
            video.src = playback.streamUrl;
        }

        return () => {

            if (hls) {
                hls.destroy();
            }

            video.removeAttribute(
                'src'
            );

            video.load();
        };

    }, [playback]);

    useEffect(() => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        const textTracks =
            video.textTracks;

        const availableSubtitleTracks =
            playback?.subtitleTracks.filter(
                track =>
                    track.deliveryUrl
            );

        for (
            let i = 0;
            i < textTracks.length;
            i++
        ) {
            const subtitle =
                availableSubtitleTracks?.[i];

            const textTrack = textTracks[i];

            if (!textTrack) continue;

            textTrack.mode =
                subtitle?.index ===
                    selectedSubtitleStreamIndex
                    ? 'showing'
                    : 'disabled';
        }

    }, [
        playback?.subtitleTracks,
        selectedSubtitleStreamIndex,
    ]);

    useEffect(() => {
        if (
            !subtitleKey ||
            !subtitleDeliveryUrl ||
            !session
        ) {
            return;
        }

        let cancelled = false;
        let objectUrl: string | null = null;

        const loadSubtitle = async () => {
            setSubtitleLines([]);

            try {
                const url =
                    await getSubtitleBlobUrl(
                        subtitleDeliveryUrl,
                        session.accessToken
                    );

                if (cancelled) {
                    URL.revokeObjectURL(url);
                    return;
                }

                objectUrl = url;
                setSubtitleBlob({ key: subtitleKey, url });

            } catch (error) {
                console.error(
                    'Error cargando subtítulos:',
                    error
                );

                if (!cancelled) {
                    setSubtitleBlob({ key: subtitleKey, url: null });
                }
            }
        };

        loadSubtitle();

        return () => {
            cancelled = true;

            if (objectUrl) {
                const urlToRevoke =
                    objectUrl;

                setTimeout(() => {
                    URL.revokeObjectURL(
                        urlToRevoke
                    );
                }, 1000);
            }
        };

    }, [
        subtitleKey,
        subtitleDeliveryUrl,
        session,
    ]);

    /**
     * Mando en modo TV (V10.4). Con los controles ocultos (o sin foco en
     * ellos): OK = reproducir/pausa, izquierda/derecha = saltos (acelerados
     * al mantener), arriba/abajo = mostrar controles y enfocar "Saltar intro"
     * o "Siguiente episodio" si están, o reproducir/pausa. Con foco en un
     * control visible, las flechas se mueven entre controles y OK lo activa;
     * en la barra de progreso, izquierda/derecha saltan. true = gestionada.
     */
    const handleTvRemoteKey = (event: KeyboardEvent): boolean => {
        const direction = getArrowDirection(event.key);
        const isOk = event.key === 'Enter';

        if (!direction && !isOk) return false;

        const target = event.target instanceof HTMLElement ? event.target : null;
        const isVisibleControl = (element: HTMLElement) =>
            controlsVisible || element.closest('[data-player-panel]') !== null;
        const onControl =
            target !== null &&
            target !== document.body &&
            target.matches(FOCUSABLE_SELECTOR) &&
            isVisibleControl(target);
        const horizontal = direction === 'left' || direction === 'right';
        const onProgress = onControl && target.matches('.player-progress');

        if (target && onControl && !(onProgress && horizontal)) {
            showControls();

            // OK activa el control enfocado (comportamiento normal).
            if (!direction) return true;

            // Otros deslizadores (volumen): izquierda/derecha los mueven.
            if (horizontal && target.matches('input[type="range"]')) return true;

            const scope = playerMenuOpen
                ? document.querySelector<HTMLElement>('[data-spatial-scope]') ?? document.body
                : document.body;
            const next = findSpatialTarget(target, direction, scope, isVisibleControl);

            event.preventDefault();
            next?.focus();
            return true;
        }

        event.preventDefault();

        if (isOk) {
            handlePlayPause();
            showControls();
            return true;
        }

        if (horizontal) {
            const sign = direction === 'left' ? -1 : 1;
            const hold = holdSkipRef.current;
            const now = performance.now();

            if (!event.repeat) {
                hold.count = 0;
                hold.lastAt = now;
                handleSkip(sign * 10);
            } else if (now - hold.lastAt >= HOLD_SKIP_INTERVAL_MS) {
                hold.count += 1;
                hold.lastAt = now;
                handleSkip(sign * getHoldSkipSeconds(hold.count));
            }

            showControls();
            return true;
        }

        // Arriba/abajo: mostrar los controles y dar foco a algo visible.
        showControls();

        const panelButton = document.querySelector<HTMLElement>(
            'button[data-player-panel], [data-player-panel] button'
        );
        const playButton = document.getElementById('player-play-pause');

        (panelButton ?? playButton)?.focus();
        return true;
    };

    // useEffectEvent: el listener se registra una vez, pero siempre ve el
    // estado y los handlers del último render (isPlaying, playerMenuOpen…).
    const onWindowKeyDown = useEffectEvent((
        event: KeyboardEvent
    ) => {
        // El menú de pistas intercepta Escape antes (fase de captura),
        // así que aquí solo llega cuando no hay menú abierto.
        // Funciona también en las pantallas de carga y error.
        if (event.key === 'Escape') {
            if (event.defaultPrevented) {
                return;
            }
            event.preventDefault();

            // Modo TV: Atrás primero oculta los controles y luego sale.
            if (isTvMode && controlsVisible && !displayError && !isEndScreenVisible) {
                hideControls();
                setHiddenByTap(true);

                if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                }
                return;
            }

            handleClose();
            return;
        }

        const video =
            videoRef.current;

        // Con un error o la pantalla final, Espacio/Enter activan sus botones.
        if (!video || displayError || isEndScreenVisible) {
            return;
        }

        if (isTvMode) {
            const remoteAction = getRemoteAction({
                key: event.key,
                keyCode: event.keyCode,
            });

            const remoteHandlers: Partial<Record<string, () => void>> = {
                playPause: handlePlayPause,
                play: () => {
                    if (video.paused) handlePlayPause();
                },
                pause: () => {
                    if (!video.paused) handlePlayPause();
                },
                fastForward: () => handleSkip(10),
                rewind: () => handleSkip(-10),
            };

            const remoteHandler = remoteAction ? remoteHandlers[remoteAction] : undefined;

            if (remoteHandler) {
                event.preventDefault();
                remoteHandler();
                showControls();
                return;
            }

            if (handleTvRemoteKey(event)) {
                return;
            }
        }

        // Accesibilidad (hallazgo 18): con el foco visible de teclado en un
        // botón, Espacio activa ese botón (como en cualquier web). Tras un clic
        // con el ratón no hay :focus-visible y Espacio sigue pausando.
        const target =
            event.target instanceof HTMLElement
                ? event.target
                : null;

        if (
            event.key === ' ' &&
            target?.matches('button:focus-visible, a[href]:focus-visible')
        ) {
            return;
        }

        // En un deslizador (volumen, progreso) las flechas lo mueven a él.
        if (
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
            target?.matches('input[type="range"]')
        ) {
            showControls();
            return;
        }

        switch (event.key) {

                case ' ':
                    event.preventDefault();
                    handlePlayPause();
                    break;

                case 'ArrowLeft':
                    event.preventDefault();
                    handleSkip(-10);
                    break;

                case 'ArrowRight':
                    event.preventDefault();
                    handleSkip(10);
                    break;

                case 'm':
                case 'M':
                    handleMuteToggle();
                    break;

                case 'f':
                case 'F':
                    void handleFullscreen();
                    break;

                case 'n':
                case 'N':
                    goToNextEpisode();
                    return;

                case 's':
                case 'S':
                    skipActiveSegment();
                    return;
            }

            showControls();
    });

    useEffect(() => {
        const handleKeyDown = (
            event: KeyboardEvent
        ) => onWindowKeyDown(event);

        window.addEventListener(
            'keydown',
            handleKeyDown
        );

        return () => {
            window.removeEventListener(
                'keydown',
                handleKeyDown
            );
        };
    }, []);

    // Con un error en pantalla, no seguir reproduciendo por detrás.
    useEffect(() => {
        if (displayError) {
            videoRef.current?.pause();
        }
    }, [displayError]);

    // Con el menú de audio/subtítulos abierto, los controles no se ocultan.
    // Se hace al abrirlo (evento) en vez de con un efecto (V7.5). Estable:
    // PlayerControls lo usa en las dependencias de sus efectos.
    const handleMenuOpenChange = useCallback((open: boolean) => {
        setPlayerMenuOpen(open);

        if (open) {
            if (controlsTimeoutRef.current !== null) {
                window.clearTimeout(controlsTimeoutRef.current);
                controlsTimeoutRef.current = null;
            }

            setControlsVisible(true);
        }
    }, []);

    useEffect(() => {
        const handleFullscreenChange =
            () => {
                const fullscreen = Boolean(document.fullscreenElement);

                setIsFullscreen(fullscreen);

                // Al salir de pantalla completa, devolver la orientación libre.
                if (!fullscreen) {
                    unlockOrientation();
                }
            };

        document.addEventListener(
            'fullscreenchange',
            handleFullscreenChange
        );

        return () => {
            document.removeEventListener(
                'fullscreenchange',
                handleFullscreenChange
            );
        };
    }, []);

    useEffect(() => {
        if (
            !subtitleTrackElement ||
            !subtitleBlobUrl
        ) {
            return;
        }

        const textTrack =
            subtitleTrackElement.track;

        // Es un objeto del DOM (TextTrack del <track>), no estado de React:
        // cambiar `mode` es la API del navegador para que emita los cues sin
        // pintarlos (los pinta SubtitleOverlay). Falso positivo de la regla.
        // eslint-disable-next-line react-hooks/immutability
        textTrack.mode =
            'hidden';

        const updateCues = () => {
            const activeCues =
                textTrack.activeCues;

            const lines: string[] =
                [];

            if (activeCues) {
                for (
                    let i = 0;
                    i < activeCues.length;
                    i++
                ) {
                    const cue =
                        activeCues[i];

                    if (
                        cue instanceof
                        VTTCue
                    ) {
                        const cueLines =
                            cue.text
                                .split(
                                    /\r?\n/
                                )
                                .map(
                                    line =>
                                        line.trim()
                                )
                                .filter(
                                    Boolean
                                );

                        lines.push(
                            ...cueLines
                        );
                    }
                }
            }

            setSubtitleLines(
                lines
            );
        };

        textTrack.addEventListener(
            'cuechange',
            updateCues
        );

        updateCues();

        return () => {
            textTrack.removeEventListener(
                'cuechange',
                updateCues
            );

            setSubtitleLines([]);
        };
    }, [
        subtitleTrackElement,
        subtitleBlobUrl,
    ]);

    useEffect(() => {
        const video =
            videoRef.current;

        if (!video) {
            return;
        }

        video.volume =
            volume;

        video.muted =
            isMuted;
        // volume/isMuted ya se aplican en sus handlers; como dependencias solo
        // vuelven a fijar el mismo valor (inofensivo) y cumplen la regla.
    }, [
        playback?.playSessionId,
        volume,
        isMuted,
    ]);

    useEffect(() => {
        const cache =
            trickplayCacheRef.current;

        return () => {
            for (
                const url
                of cache.values()
            ) {
                URL.revokeObjectURL(
                    url
                );
            }

            cache.clear();
        };
    }, [
        itemId
    ]);

    const handlePlay = () => {
        setIsPlaying(true);
        // Al empezar a reproducir: mostrar controles y programar su ocultación
        // (antes lo hacía un efecto sobre `isPlaying`). En pausa se ven siempre.
        showControls(true);
        void reportStart();
    };

    const handlePause = () => {
        setIsPlaying(false);
        setHiddenByTap(false);
        void reportPause();
    };

    const handleEnded = async () => {
        if (nextEpisode && !isNextDismissed) {
            goToNextEpisode();
            return;
        }

        await reportStopped();

        // Películas: ofrecer títulos similares antes de cerrar.
        if (playback && !playback.seriesId && session) {
            const endedItemId = itemId;
            let items: MediaItem[] = [];

            try {
                items = await getSimilarItems(endedItemId, session);
            } catch (error) {
                console.warn('No se pudieron obtener recomendaciones:', error);
            }

            // El usuario pudo salir (Escape/Volver) mientras se consultaba.
            if (!mountedRef.current) {
                return;
            }

            if (items.length > 0) {
                setEndScreen({ itemId: endedItemId, items });
                // Mostrar el cursor (el contenedor lo oculta con los controles).
                setControlsVisible(true);
                return;
            }
        }

        onClose();
    };

    const handleVideoError = () => {
        const video = videoRef.current;
        const mediaError = video?.error;

        if (!video || !mediaError || !playback) {
            return;
        }

        // hls.js gestiona (y reintenta) sus propios errores.
        if (playback.isHls && Hls.isSupported()) {
            return;
        }

        if (mediaError.code === MediaError.MEDIA_ERR_ABORTED) {
            return;
        }

        console.error('Error del elemento video:', mediaError);

        if (
            (
                mediaError.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED ||
                mediaError.code === MediaError.MEDIA_ERR_DECODE
            ) &&
            tryTranscodeFallback()
        ) {
            return;
        }

        setIsBuffering(false);
        setPlaybackError(
            getMediaErrorMessage(mediaError.code)
        );
    };

    const handleAudioChange = (
        audioStreamIndex: number
    ) => {

        // console.log(
        //     'Cambio de audio:',
        //     audioStreamIndex
        // );
        const video =
            videoRef.current;

        if (video) {
            pendingSeekRef.current =
                video.currentTime;
        }

        setSelectedAudioStreamIndex(
            audioStreamIndex
        );

        const language =
            playback?.audioTracks.find(
                (track) => track.index === audioStreamIndex
            )?.language;

        if (playback?.seriesId && language) {
            saveSeriesTrackPreference(
                playback.seriesId,
                { audioLanguage: language }
            );
        }
    };

    const handleSubtitleChange = (
        subtitleStreamIndex?: number
    ) => {
        setSelectedSubtitleStreamIndex(
            subtitleStreamIndex
        );

        if (playback?.seriesId) {
            const track =
                subtitleStreamIndex === undefined
                    ? undefined
                    : playback.subtitleTracks.find(
                        (subtitle) => subtitle.index === subtitleStreamIndex
                    );

            if (subtitleStreamIndex === undefined) {
                saveSeriesTrackPreference(
                    playback.seriesId,
                    { subtitleLanguage: null }
                );
            } else if (track?.language) {
                saveSeriesTrackPreference(
                    playback.seriesId,
                    {
                        subtitleLanguage: track.language,
                        subtitleForced: track.isForced,
                    }
                );
            }
        }

        if (
            subtitleStreamIndex ===
            undefined
        ) {
            setSubtitleLines([]);
        }
    };
    

    // Sin sesión todavía: pantallas completas. Con sesión, los errores se
    // muestran encima del reproductor para no desmontar el <video>/hls.js.
    if (!playback) {
        return isLoading
            ? (
                <PlayerStatusScreen
                    variant="loading"
                    message="Cargando reproducción..."
                    onBack={handleClose}
                />
            )
            : (
                <PlayerStatusScreen
                    variant="error"
                    message={error ?? 'No hay fuente de reproducción.'}
                    onRetry={retryPlayback}
                    onBack={handleClose}
                />
            );
    }


    return (
        <div
            ref={playerRef}
            data-subtitle-size={
                subtitleSize
            }
            // Eventos de puntero (no de ratón): tras un toque el navegador
            // emite un `mousemove` de compatibilidad que volvería a mostrar
            // los controles recién ocultados.
            onPointerMove={(event) => {
                // Con el dedo solo se prolonga la visibilidad (p. ej. al
                // arrastrar la barra de progreso), no se muestran.
                if (event.pointerType === 'mouse' || controlsVisible) {
                    showControls();
                }
            }}
            onPointerDown={(event) => {
                lastPointerTypeRef.current = event.pointerType;

                if (controlsVisible) {
                    showControls();
                }
            }}
            onPointerUp={handlePlayerPointerUp}
            onPointerLeave={(event) => {
                if (event.pointerType === 'mouse' && isPlaying) {
                    setControlsVisible(false);
                }
            }}
            className={`
                fixed
                inset-0
                z-100
                overflow-hidden
                bg-black

                ${controlsVisible
                            ? 'cursor-default'
                            : 'cursor-none'
                        }
            `}
        >

            {displayError && (
                <PlayerStatusScreen
                    variant="error"
                    layout="overlay"
                    message={displayError}
                    onRetry={formatError ? undefined : retryPlayback}
                    onBack={handleClose}
                />
            )}

            {showNextEpisodeCard && nextEpisode && (
                <NextEpisodeCard
                    episode={nextEpisode}
                    secondsRemaining={secondsUntilNext}
                    onPlayNow={goToNextEpisode}
                    onDismiss={() => setNextDismissedFor(itemId)}
                />
            )}

            {isEndScreenVisible && endScreen && (
                <PlayerEndScreen
                    title={playerTitle ?? playback?.title ?? ''}
                    items={endScreen.items}
                    resolvingItemId={resolvingItemId}
                    onSelect={playRecommendation}
                    onReplay={replayFromStart}
                    onBack={handleClose}
                />
            )}

            {activeSkipSegment && activeSkipSegment.kind !== 'Outro' && (
                <SkipSegmentButton
                    kind={activeSkipSegment.kind}
                    onSkip={skipActiveSegment}
                />
            )}

            {!displayError && (isBuffering || isLoading) && (
                <div
                    className="
                        pointer-events-none
                        absolute
                        inset-0
                        z-20
                        flex
                        items-center
                        justify-center
                    "
                >
                    <div
                        className="
                            h-15
                            w-15
                            animate-spin
                            rounded-full
                            border-6
                            border-white/25
                            border-t-amber-400
                        "
                    />
                </div>
            )}

            <video
                ref={videoRef}

                onClick={
                    handleVideoClick
                }

                onDoubleClick={
                    handleVideoDoubleClick
                }


                onPlay={handlePlay}
                onPause={handlePause}
                onEnded={handleEnded}
                onError={handleVideoError}

                onTimeUpdate={
                    handleTimeUpdate
                }

                onDurationChange={
                    handleDurationChange
                }

                onLoadedMetadata={
                    handleLoadedMetadata
                }

                onWaiting={() =>
                    setIsBuffering(true)
                }
                onCanPlay={() =>
                    setIsBuffering(false)
                }
                onPlaying={() =>
                    setIsBuffering(false)
                }

                autoPlay
                className="
                    h-full
                    w-full
                    object-contain
                    bg-black
                "
            >

                {subtitleBlobUrl && (
                    <track
                        ref={
                            setSubtitleTrackElement
                        }
                        key={`${playback.playSessionId}-${selectedSubtitleStreamIndex}`}
                        kind="subtitles"
                        src={subtitleBlobUrl}
                        srcLang={
                            selectedSubtitleTrack?.language ??
                            'und'
                        }
                        label={
                            selectedSubtitleTrack?.title ??
                            selectedSubtitleTrack?.language ??
                            'Subtítulos'
                        }
                    />
                )}

            </video>

            <SubtitleOverlay
                lines={
                    visibleSubtitleLines
                }
                size={
                    subtitleSize
                }
                controlsVisible={
                    controlsVisible
                }
            />

            <PlayerFeedback
                type={playerFeedback}
            />

            {!displayError && !isEndScreenVisible && (
                <TouchPlaybackControls
                    visible={controlsVisible}
                    isPlaying={isPlaying}
                    isBuffering={isBuffering || isLoading}
                    onPlayPause={handlePlayPause}
                    onSkip={handleSkip}
                />
            )}

            <div
                className={`
                    absolute
                    inset-x-0
                    top-0
                    z-30

                    bg-linear-to-b
                    from-black/70
                    to-transparent

                    px-6
                    pb-16
                    pt-6

                    transition-opacity
                    duration-300

                    ${controlsVisible
                        ? 'opacity-100'
                        : 'pointer-events-none opacity-0'
                    }
                `}
            >

                <PlayerHeader
                    title={
                        playerTitle ?? ''
                    }
                    subtitle={
                        playerSubtitle
                    }
                    visible={
                        controlsVisible
                    }
                    onBack={handleClose}
                />
            </div>

            <div
                className={`
                    transition-all
                    duration-300

                    ${controlsVisible
                        ? 'opacity-100 translate-y-0'
                        : 'pointer-events-none opacity-0 translate-y-3'
                    }
                `}
            >
                <PlayerControls
                    isPlaying={
                        isPlaying
                    }

                    currentTime={
                        currentTime
                    }

                    duration={
                        duration
                    }

                    volume={
                        volume
                    }

                    isMuted={
                        isMuted
                    }

                    onPlayPause={
                        handlePlayPause
                    }

                    onSeek={
                        handleSeek
                    }

                    onVolumeChange={
                        handleVolumeChange
                    }

                    onMuteToggle={
                        handleMuteToggle
                    }

                    onFullscreen={
                        handleFullscreen
                    }

                    audioTracks={
                        playback.audioTracks
                    }

                    subtitleTracks={
                        playback.subtitleTracks
                    }

                    selectedAudioStreamIndex={
                        selectedAudioStreamIndex ??
                        playback.selectedAudioStreamIndex
                    }

                    selectedSubtitleStreamIndex={
                        selectedSubtitleStreamIndex
                    }

                    onAudioChange={
                        handleAudioChange
                    }

                    onSubtitleChange={
                        handleSubtitleChange
                    }

                    onMenuOpenChange={
                        handleMenuOpenChange
                    }

                    onSkip={handleSkip}

                    isFullscreen={isFullscreen}
                    
                    subtitleSize={
                        subtitleSize
                    }

                    onSubtitleSizeChange={
                        handleSubtitleSizeChange
                    }

                    trickplay={
                        playback.trickplay
                    }

                    getTrickplayImage={
                        handleGetTrickplayImage
                    }

                    onNextEpisode={
                        nextEpisode
                            ? goToNextEpisode
                            : undefined
                    }
                />
            </div>


        </div>
    );
}