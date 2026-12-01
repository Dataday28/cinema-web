import { Play, X } from 'lucide-react';
import type { Episode } from '@jellyfin-cinema/core/types/media';
import { formatPlayerTime } from '@jellyfin-cinema/core/utils/time';

interface NextEpisodeCardProps {
    episode: Episode;
    /** Segundos hasta que termine el episodio actual (y empiece el siguiente). */
    secondsRemaining: number;
    onPlayNow: () => void;
    onDismiss: () => void;
}

/**
 * Aparece al final del episodio. La cuenta atrás sigue el tiempo del video
 * (si se pausa, se detiene) y al terminar se pasa al siguiente episodio.
 */
export function NextEpisodeCard({
    episode,
    secondsRemaining,
    onPlayNow,
    onDismiss,
}: NextEpisodeCardProps) {

    const seconds =
        Math.max(0, Math.ceil(secondsRemaining));

    // Con el segmento de créditos la tarjeta puede salir minutos antes.
    const countdown =
        seconds >= 60
            ? formatPlayerTime(seconds)
            : `${seconds} s`;

    return (
        <aside
            data-player-panel
            aria-label="Siguiente episodio"
            className="
                absolute
                inset-x-3 bottom-32
                z-40
                flex gap-3
                sm:inset-x-auto sm:bottom-36 sm:right-8 sm:w-96 sm:gap-4
                rounded-lg
                border border-white/10
                bg-black/85
                p-3
                text-white
                shadow-2xl
                backdrop-blur-sm
            "
        >
            {episode.image && (
                <img
                    src={episode.image}
                    alt=""
                    className="aspect-video w-24 shrink-0 rounded object-cover sm:w-32"
                />
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <p className="text-xs uppercase tracking-wide text-white/60">
                    Siguiente episodio
                </p>

                <p className="truncate font-semibold">
                    T{episode.seasonNumber}:E{episode.episodeNumber} · {episode.title}
                </p>

                <p className="mb-2 text-sm text-white/60" aria-live="polite">
                    Comienza en {countdown}
                </p>

                <div className="mt-auto flex gap-2">
                    <button
                        type="button"
                        onClick={onPlayNow}
                        className="
                            flex items-center gap-1.5
                            cursor-pointer
                            rounded
                            bg-white
                            px-3 py-1.5
                            text-sm font-semibold text-black
                            hover:bg-gray-200
                            focus:outline-none
                            focus-visible:ring-2
                            focus-visible:ring-sky-400
                        "
                    >
                        <Play size={14} fill="currentColor" />
                        Reproducir ahora
                    </button>

                    <button
                        type="button"
                        onClick={onDismiss}
                        aria-label="Ocultar y no pasar al siguiente episodio"
                        title="Ocultar"
                        className="
                            flex items-center justify-center
                            cursor-pointer
                            rounded
                            bg-white/15
                            px-2
                            hover:bg-white/25
                            focus:outline-none
                            focus-visible:ring-2
                            focus-visible:ring-sky-400
                        "
                    >
                        <X size={16} />
                    </button>
                </div>
            </div>
        </aside>
    );
}
