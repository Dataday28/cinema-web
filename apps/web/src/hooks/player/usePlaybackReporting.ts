import {
    useCallback,
    useEffect,
    useRef,
    type RefObject,
} from 'react';
import {
    reportPlaybackProgress,
    reportPlaybackStart,
    reportPlaybackStopped,
    reportPlaybackStoppedOnUnload,
} from '../../services/jellyfin/playback';
import type { JellyfinSession } from '@jellyfin-cinema/core/jellyfin/auth';
import type { PlaybackSession } from '@jellyfin-cinema/core/types/playback';
import { secondsToTicks } from '@jellyfin-cinema/core/utils/time';

const PROGRESS_INTERVAL_MS = 10_000;

interface UsePlaybackReportingParams {
    videoRef: RefObject<HTMLVideoElement | null>;
    playback: PlaybackSession | null;
    session: JellyfinSession | null;
}

/**
 * Centraliza los reportes Start / Progress / Stopped hacia Jellyfin.
 *
 * Cada objeto `playback` (una PlaySession) se reporta como máximo una vez
 * como iniciado y una vez como detenido. Stopped se envía al:
 * - terminar el video (reportStopped desde onEnded),
 * - salir del reproductor (reportStopped desde handleClose),
 * - cambiar de PlaySession (p. ej. cambio de audio) o desmontar Watch,
 * - cerrar/recargar la pestaña (`pagehide`, con fetch keepalive).
 */
export function usePlaybackReporting({
    videoRef,
    playback,
    session,
}: UsePlaybackReportingParams) {

    const playbackRef = useRef(playback);
    const sessionRef = useRef(session);
    const lastPositionRef = useRef(0);
    const startedForRef = useRef<PlaybackSession | null>(null);
    const stoppedForRef = useRef<PlaybackSession | null>(null);

    useEffect(() => {
        playbackRef.current = playback;
        sessionRef.current = session;
    }, [playback, session]);

    const getPositionTicks = useCallback(() => {
        const video = videoRef.current;

        // Al desmontar, el <video> ya no existe: usar la última posición conocida.
        const seconds =
            video && Number.isFinite(video.currentTime) && video.currentTime > 0
                ? video.currentTime
                : lastPositionRef.current;

        return secondsToTicks(seconds);
    }, [videoRef]);

    const buildReport = useCallback((
        target: PlaybackSession,
        currentSession: JellyfinSession,
        isPaused?: boolean
    ) => ({
        accessToken: currentSession.accessToken,
        itemId: target.itemId,
        mediaSourceId: target.mediaSourceId,
        playSessionId: target.playSessionId,
        positionTicks: getPositionTicks(),
        isPaused,
        method: target.method,
    }), [getPositionTicks]);

    /** Marca como detenida `target` si se inició y aún no se detuvo. */
    const claimStop = (
        target: PlaybackSession | null
    ): target is PlaybackSession => {
        if (
            !target ||
            startedForRef.current !== target ||
            stoppedForRef.current === target
        ) {
            return false;
        }

        stoppedForRef.current = target;
        return true;
    };

    const stopFor = useCallback(async (
        target: PlaybackSession | null
    ) => {
        const currentSession = sessionRef.current;

        if (!currentSession || !claimStop(target)) {
            return;
        }

        try {
            await reportPlaybackStopped(
                buildReport(target, currentSession)
            );
        } catch (error) {
            console.error('Error reportando parada:', error);
        }
    }, [buildReport]);

    const reportStart = useCallback(async () => {
        const target = playbackRef.current;
        const currentSession = sessionRef.current;

        if (
            !target ||
            !currentSession ||
            startedForRef.current === target
        ) {
            return;
        }

        startedForRef.current = target;

        try {
            await reportPlaybackStart(
                buildReport(target, currentSession)
            );
        } catch (error) {
            console.error('Error reportando inicio:', error);
        }
    }, [buildReport]);

    const reportPause = useCallback(async () => {
        const target = playbackRef.current;
        const currentSession = sessionRef.current;
        const video = videoRef.current;

        if (
            !target ||
            !currentSession ||
            video?.ended ||
            stoppedForRef.current === target
        ) {
            return;
        }

        try {
            await reportPlaybackProgress(
                buildReport(target, currentSession, true)
            );
        } catch (error) {
            console.error('Error reportando pausa:', error);
        }
    }, [buildReport, videoRef]);

    /** Reporta Stopped de la PlaySession actual (idempotente). */
    const reportStopped = useCallback(
        () => stopFor(playbackRef.current),
        [stopFor]
    );

    // Última posición conocida, para poder reportarla tras desmontar el <video>.
    useEffect(() => {
        const video = videoRef.current;

        if (!video || !playback) {
            return;
        }

        const handleTimeUpdate = () => {
            if (Number.isFinite(video.currentTime) && video.currentTime > 0) {
                lastPositionRef.current = video.currentTime;
            }
        };

        video.addEventListener('timeupdate', handleTimeUpdate);

        return () => {
            video.removeEventListener('timeupdate', handleTimeUpdate);
        };
    }, [playback, videoRef]);

    // Progreso periódico mientras se reproduce.
    useEffect(() => {
        if (!playback || !session) {
            return;
        }

        const interval = window.setInterval(async () => {
            const video = videoRef.current;

            if (
                !video ||
                video.paused ||
                video.ended ||
                startedForRef.current !== playback ||
                stoppedForRef.current === playback
            ) {
                return;
            }

            try {
                await reportPlaybackProgress(
                    buildReport(playback, session, false)
                );
            } catch (error) {
                console.error('Error reportando progreso:', error);
            }
        }, PROGRESS_INTERVAL_MS);

        return () => {
            window.clearInterval(interval);
        };
    }, [playback, session, videoRef, buildReport]);

    // Cambio de PlaySession (cambio de audio, otro episodio) o desmontaje.
    useEffect(() => {
        if (!playback) {
            return;
        }

        return () => {
            void stopFor(playback);
        };
    }, [playback, stopFor]);

    // Cerrar o recargar la pestaña: React no desmonta, así que se usa pagehide.
    useEffect(() => {
        const handlePageHide = () => {
            const target = playbackRef.current;
            const currentSession = sessionRef.current;

            if (!currentSession || !claimStop(target)) {
                return;
            }

            reportPlaybackStoppedOnUnload(
                buildReport(target, currentSession)
            );
        };

        window.addEventListener('pagehide', handlePageHide);

        return () => {
            window.removeEventListener('pagehide', handlePageHide);
        };
    }, [buildReport]);

    return {
        reportStart,
        reportPause,
        reportStopped,
    };
}
