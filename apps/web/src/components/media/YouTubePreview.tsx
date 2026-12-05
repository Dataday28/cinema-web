import { useEffect, useEffectEvent, useRef } from 'react';

export interface YouTubePreviewProps {
    videoId: string;
    muted: boolean;
    /**
     * Aplicar `muted` al arrancar el vídeo (Hero y detalles). Sin él, el vídeo
     * empieza con sonido y `muted` solo actúa al cambiar (comportamiento
     * validado de MediaPreview V2, que no lo usa).
     */
    syncMuteOnReady?: boolean;
    onReady?: () => void;
    onEnded?: () => void;
    onError?: () => void;
}

interface YTPlayer {
    mute(): void;
    unMute(): void;
    isMuted(): boolean;
    setVolume(volume: number): void;
    playVideo(): void;
    destroy(): void;
}

interface YTPlayerEvent {
    target: YTPlayer;
    data: number;
}

interface YTNamespace {
    Player: new (
        element: HTMLElement,
        options: {
            videoId: string;
            playerVars: Record<string, number | string>;
            events: {
                onReady: (event: YTPlayerEvent) => void;
                onStateChange: (event: YTPlayerEvent) => void;
                onError: () => void;
            };
        }
    ) => YTPlayer;
}

declare global {
    interface Window {
        YT?: YTNamespace;
        onYouTubeIframeAPIReady?: () => void;
    }
}

let youtubeApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeAPI(): Promise<YTNamespace> {
    if (window.YT?.Player) {
        return Promise.resolve(window.YT);
    }

    if (youtubeApiPromise) {
        return youtubeApiPromise;
    }

    youtubeApiPromise = new Promise<YTNamespace>((resolve, reject) => {
        const previousCallback =
            window.onYouTubeIframeAPIReady;

        const timeout = window.setTimeout(() => {
            reject(new Error('YouTube API timeout'));
        }, 15000);

        window.onYouTubeIframeAPIReady = () => {
            previousCallback?.();
            window.clearTimeout(timeout);

            if (window.YT?.Player) {
                resolve(window.YT);
            } else {
                reject(new Error('YouTube API unavailable'));
            }
        };

        if (!document.querySelector(
            'script[src="https://www.youtube.com/iframe_api"]'
        )) {
            const script = document.createElement('script');
            script.src = 'https://www.youtube.com/iframe_api';
            script.async = true;
            script.onerror = () => {
                window.clearTimeout(timeout);
                reject(new Error('YouTube API load failed'));
            };

            document.head.appendChild(script);
        }
    }).catch((error) => {
        youtubeApiPromise = null;
        throw error;
    });

    return youtubeApiPromise;
}

export function YouTubePreview({
    videoId,
    muted,
    syncMuteOnReady = false,
    onReady,
    onEnded,
    onError,
}: YouTubePreviewProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YTPlayer | null>(null);

    // Callbacks del padre leídos al ocurrir el evento: el reproductor solo se
    // recrea al cambiar de vídeo, no cuando cambia la identidad de un callback.
    const emitReady = useEffectEvent(() => onReady?.());
    const emitEnded = useEffectEvent(() => onEnded?.());
    const emitError = useEffectEvent(() => onError?.());
    const shouldStartMuted = useEffectEvent(() => syncMuteOnReady && muted);

    useEffect(() => {
        let cancelled = false;
        let player: YTPlayer | null = null;
        let playbackStarted = false;
        let failureReported = false;

        // El contenedor ya existe al ejecutarse el efecto; se usa la misma
        // referencia en la limpieza.
        const container = containerRef.current;

        // Un solo aviso de error por vídeo (antes se avisaba dos veces).
        const reportFailure = () => {
            if (cancelled || failureReported || playbackStarted) {
                return;
            }

            failureReported = true;
            window.clearTimeout(playbackTimeout);
            emitError();
        };

        const playbackTimeout = window.setTimeout(reportFailure, 12000);

        const initialize = async () => {
            try {
                const YT = await loadYouTubeAPI();

                if (cancelled || !container) {
                    return;
                }

                const element = document.createElement('div');
                container.appendChild(element);

                player = new YT.Player(element, {
                    videoId,
                    playerVars: {
                        autoplay: 1,
                        controls: 0,
                        disablekb: 1,
                        fs: 0,
                        playsinline: 1,
                        rel: 0,
                        enablejsapi: 1,
                        origin: window.location.origin,
                    },
                    events: {
                        onReady: (event) => {
                            if (cancelled) return;

                            event.target.setVolume(70);

                            // Silenciar antes de playVideo: el navegador permite
                            // el autoplay silenciado sin interacción previa.
                            if (shouldStartMuted()) {
                                event.target.mute();
                            }

                            event.target.playVideo();
                        },
                        onStateChange: (event) => {
                            if (cancelled) return;

                            switch (event.data) {
                                case 1:
                                    playbackStarted = true;
                                    window.clearTimeout(playbackTimeout);
                                    emitReady();
                                    break;

                                case 0:
                                    // El tráiler terminó
                                    emitEnded();
                                    break;
                            }
                        },
                        onError: () => {
                            window.clearTimeout(playbackTimeout);

                            // Como antes: un error del reproductor también cuenta
                            // si ya había empezado (pasa al siguiente tráiler).
                            if (cancelled || failureReported) return;

                            failureReported = true;
                            emitError();
                        },
                    },
                });

                playerRef.current = player;
            } catch (error) {
                console.warn('YouTube preview:', error);
                reportFailure();
            }
        };

        void initialize();

        return () => {
            cancelled = true;
            window.clearTimeout(playbackTimeout);
            playerRef.current = null;

            if (player) {
                player.destroy();
            }

            container?.replaceChildren();
        };
    }, [videoId]);

    useEffect(() => {
        const player = playerRef.current;

        if (!player) return;

        if (muted) {
            player.mute();
        } else {
            player.setVolume(70);
            player.unMute();
        }
    }, [muted]);

    return (
        <div
            ref={containerRef}
            className="
                pointer-events-none
                absolute inset-0
                h-full w-full
                overflow-hidden
                [&_iframe]:h-full
                [&_iframe]:w-full
            "
        />
    );
}