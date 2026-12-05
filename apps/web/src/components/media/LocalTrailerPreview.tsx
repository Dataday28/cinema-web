import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getPreviewSource } from '../../services/jellyfin/preview';

/** Sin empezar en este tiempo se da por fallido (como el de YouTube). */
const PLAYBACK_TIMEOUT_MS = 12000;

interface LocalTrailerPreviewProps {
    /** Id del elemento de Jellyfin del tráiler (archivo en la carpeta del título). */
    itemId: string;
    muted: boolean;
    onReady?: () => void;
    onEnded?: () => void;
    onError?: () => void;
}

/**
 * Tráiler local de Jellyfin (V12.7d3) en un `<video>`, con las mismas señales
 * que `YouTubePreview`. Solo reproducción directa (mp4, webm…; la misma
 * fuente que las vistas previas, `getPreviewSource`): si el navegador no puede
 * con el archivo, avisa del error y se prueba el siguiente tráiler (YouTube).
 * No se informa de la reproducción al servidor: no cambia el progreso.
 */
export function LocalTrailerPreview({ itemId, muted, onReady, onEnded, onError }: LocalTrailerPreviewProps) {
    const { session } = useAuth();
    const videoRef = useRef<HTMLVideoElement>(null);
    const [url, setUrl] = useState<string | null>(null);
    const started = useRef(false);
    const failed = useRef(false);

    // Un solo aviso de error por tráiler, y ninguno si ya empezó.
    const fail = () => {
        if (failed.current || started.current) return;

        failed.current = true;
        onError?.();
    };
    const reportFailure = useEffectEvent(fail);

    useEffect(() => {
        if (!session) {
            reportFailure();
            return;
        }

        let cancelled = false;
        const timeout = window.setTimeout(() => reportFailure(), PLAYBACK_TIMEOUT_MS);

        getPreviewSource({ itemId, accessToken: session.accessToken, userId: session.userId })
            .then((source) => {
                if (cancelled) return;

                if (!source) {
                    reportFailure();
                    return;
                }

                setUrl(source.url);
            })
            .catch(() => {
                // Sin la URL en el registro: lleva la clave de acceso.
                if (!cancelled) reportFailure();
            });

        return () => {
            cancelled = true;
            window.clearTimeout(timeout);
        };
    }, [itemId, session]);

    // `muted` de React no se refleja de forma fiable en el elemento: se fija a mano.
    useEffect(() => {
        const video = videoRef.current;

        if (!video) return;

        video.muted = muted;
        video.volume = 0.7;
    }, [muted, url]);

    const startPlayback = () => {
        const video = videoRef.current;

        if (!video) return;

        video.play().catch((error: unknown) => {
            // El navegador no deja empezar con sonido sin interacción: silenciado.
            if (error instanceof DOMException && error.name === 'NotAllowedError' && !video.muted) {
                video.muted = true;
                video.play().catch(fail);
                return;
            }

            fail();
        });
    };

    if (!url) return null;

    return (
        <video
            ref={videoRef}
            src={url}
            preload="auto"
            playsInline
            disablePictureInPicture
            onLoadedData={startPlayback}
            onPlaying={() => {
                if (started.current) return;

                started.current = true;
                onReady?.();
            }}
            onEnded={() => {
                if (started.current) onEnded?.();
            }}
            onError={fail}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
    );
}
