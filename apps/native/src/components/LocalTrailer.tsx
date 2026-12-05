import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';

import { getPlayback } from '../jellyfin/playback';
import type { StoredSession } from '../jellyfin/session';

/** Sin empezar en este tiempo se da por fallido (como el de YouTube). */
const PLAYBACK_TIMEOUT_MS = 12000;

interface Props {
    /** Id del elemento de Jellyfin del tráiler (archivo en la carpeta del título). */
    trailerId: string;
    session: StoredSession;
    muted: boolean;
    onReady: () => void;
    onEnded: () => void;
    onError: () => void;
    /** Cargando más vídeo: mejor ver la imagen mientras tanto. */
    onBuffering?: (buffering: boolean) => void;
}

/**
 * Tráiler local de Jellyfin (V12.7d3) con el reproductor nativo de la app
 * (`expo-video`), con las mismas señales que `YouTubeTrailer`. Mucho más
 * ligero que el reproductor web de YouTube: sin WebView y con decodificación
 * por hardware. La fuente se pide como un vídeo más (`getPlayback`: directa
 * si el dispositivo puede, si no convertida); el token va en la cabecera.
 * No se informa de la reproducción al servidor: no cambia el progreso ni
 * marca nada como visto.
 */
export function LocalTrailer({ trailerId, session, muted, onReady, onEnded, onError, onBuffering }: Props) {
    const player = useVideoPlayer(null, (p) => {
        p.muted = muted;
        p.loop = false;
        // Silenciado no interrumpe la música de otras apps (móvil).
        p.audioMixingMode = 'auto';
    });
    const started = useRef(false);
    const failed = useRef(false);
    const callbacks = useRef({ onReady, onEnded, onError, onBuffering });

    useEffect(() => {
        callbacks.current = { onReady, onEnded, onError, onBuffering };
    });

    const fail = () => {
        if (failed.current || started.current) return;

        failed.current = true;
        callbacks.current.onError();
    };
    const failRef = useRef(fail);

    useEffect(() => {
        failRef.current = fail;
    });

    useEffect(() => {
        let cancelled = false;
        const timer = setTimeout(() => failRef.current(), PLAYBACK_TIMEOUT_MS);

        getPlayback(session, trailerId)
            .then((playback) => {
                if (cancelled) return;

                return player
                    .replaceAsync({
                        uri: playback.url,
                        headers: playback.headers,
                        contentType: playback.isHls ? 'hls' : 'auto',
                    })
                    .then(() => {
                        if (!cancelled) player.play();
                    });
            })
            .catch(() => {
                // Sin detalles en el registro (la URL lleva datos del servidor).
                if (!cancelled) failRef.current();
            });

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [player, session, trailerId]);

    useEffect(() => {
        player.muted = muted;
    }, [player, muted]);

    useEventListener(player, 'playingChange', ({ isPlaying }) => {
        if (!isPlaying || started.current) return;

        started.current = true;
        callbacks.current.onBuffering?.(false);
        callbacks.current.onReady();
    });

    useEventListener(player, 'statusChange', ({ status }) => {
        if (status === 'error') {
            failRef.current();
            return;
        }

        if (started.current) callbacks.current.onBuffering?.(status === 'loading');
    });

    // Sin fuente, `expo-video` también emite el final: solo cuenta si ya empezó.
    useEventListener(player, 'playToEnd', () => {
        if (started.current) callbacks.current.onEnded();
    });

    return (
        <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
            // TextureView: respeta la opacidad del fundido (SurfaceView se pinta aparte).
            surfaceType="textureView"
            allowsPictureInPicture={false}
        />
    );
}
