import { Play } from 'lucide-react';
import { usePlayback } from '../../context/PlaybackContext';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

interface EpisodeResultsProps {
    items: MediaItem[];
}

function formatEpisodeCode(item: MediaItem): string | null {
    if (item.seasonNumber === undefined || item.episodeNumber === undefined) {
        return null;
    }

    return `T${item.seasonNumber}:E${item.episodeNumber}`;
}

/**
 * Episodios encontrados. No se usan MediaCard porque su imagen es la de la
 * serie (todos los episodios se verían iguales) y no muestra el título.
 * Clic/Enter reproduce el episodio.
 */
export function EpisodeResults({ items }: EpisodeResultsProps) {
    const { playItem, resolvingItemId } = usePlayback();

    return (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
            {items.map((item) => {
                const code = formatEpisodeCode(item);
                const isResolving = resolvingItemId === item.id;

                return (
                    <li key={item.episodeId ?? item.id}>
                        <button
                            type="button"
                            onClick={() => void playItem(item)}
                            aria-label={`Reproducir ${item.seriesName ?? ''} ${code ?? ''} ${item.title}`.replace(/\s+/g, ' ').trim()}
                            className="
                                group flex w-full items-center gap-3
                                cursor-pointer
                                rounded-lg
                                bg-white/5 p-2
                                text-left
                                transition-colors
                                hover:bg-white/10
                                focus:outline-none
                                focus-visible:ring-2
                                focus-visible:ring-sky-400
                            "
                        >
                            <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded bg-[#181818]">
                                <img
                                    src={item.image}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-cover"
                                />

                                <div
                                    aria-hidden="true"
                                    className={`
                                        absolute inset-0 flex items-center justify-center
                                        bg-black/50 transition-opacity
                                        ${isResolving
                                            ? 'opacity-100'
                                            : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                                        }
                                    `}
                                >
                                    <Play size={20} className="fill-white text-white" />
                                </div>

                                {item.progress !== undefined && item.progress > 0 && (
                                    <div className="absolute inset-x-0 bottom-0 h-1 bg-white/30">
                                        <div
                                            className="h-full bg-red-600"
                                            style={{ width: `${item.progress}%` }}
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="min-w-0">
                                {item.seriesName && (
                                    <p className="truncate text-xs text-white/60">
                                        {item.seriesName}
                                    </p>
                                )}

                                <p className="truncate text-sm font-semibold text-white">
                                    {code && <span className="text-white/60">{code} · </span>}
                                    {item.title}
                                </p>
                            </div>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
