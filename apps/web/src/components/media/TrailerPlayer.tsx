import type { TrailerInfo } from '../../services/jellyfin/traileres';
import { LocalTrailerPreview } from './LocalTrailerPreview';
import { YouTubePreview, type YouTubePreviewProps } from './YouTubePreview';

type TrailerPlayerProps = Omit<YouTubePreviewProps, 'videoId'> & {
    trailer: TrailerInfo;
};

/**
 * Reproductor del tráiler elegido (V12.7d3): el `<video>` para los locales de
 * Jellyfin y el de YouTube para los remotos, con las mismas señales. Montar
 * con una `key` por tráiler.
 */
export function TrailerPlayer({ trailer, ...props }: TrailerPlayerProps) {
    if (trailer.provider === 'local') {
        return (
            <LocalTrailerPreview
                itemId={trailer.id}
                muted={props.muted}
                onReady={props.onReady}
                onEnded={props.onEnded}
                onError={props.onError}
            />
        );
    }

    return <YouTubePreview videoId={trailer.id} {...props} />;
}
