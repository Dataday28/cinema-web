import { ArrowLeft, RotateCcw } from 'lucide-react';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

interface PlayerEndScreenProps {
    title: string;
    items: MediaItem[];
    /** Id del elemento que se está resolviendo (series → episodio). */
    resolvingItemId: string | null;
    onSelect: (item: MediaItem) => void;
    onReplay: () => void;
    onBack: () => void;
}

/**
 * V4.5: al terminar una película, recomendaciones de títulos similares.
 * Solo se muestra si Jellyfin devolvió alguno; si no, el reproductor se
 * cierra como antes.
 */
export function PlayerEndScreen({
    title,
    items,
    resolvingItemId,
    onSelect,
    onReplay,
    onBack,
}: PlayerEndScreenProps) {

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="player-end-title"
            className="
                absolute inset-0 z-50
                flex flex-col justify-center
                overflow-y-auto
                bg-black/90
                px-12 py-10
                text-white
            "
        >
            <p className="text-sm uppercase tracking-wide text-white/60">
                Terminaste de ver
            </p>

            <h2
                id="player-end-title"
                className="mb-8 text-3xl font-bold"
            >
                {title}
            </h2>

            <h3 className="mb-4 text-xl font-semibold">
                Te puede interesar
            </h3>

            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                {items.map((item, index) => {
                    const isResolving =
                        resolvingItemId === item.id;

                    return (
                        <li key={item.id}>
                            <button
                                type="button"
                                autoFocus={index === 0}
                                disabled={resolvingItemId !== null}
                                onClick={() => onSelect(item)}
                                aria-label={`Reproducir ${item.title}`}
                                className="
                                    group w-full
                                    cursor-pointer
                                    text-left
                                    rounded-md
                                    focus:outline-none
                                    focus-visible:ring-2
                                    focus-visible:ring-sky-400
                                    disabled:cursor-wait
                                "
                            >
                                <div className="relative aspect-video overflow-hidden rounded-md bg-white/10">
                                    <img
                                        src={item.backdrop ?? item.image}
                                        alt=""
                                        loading="lazy"
                                        className="
                                            h-full w-full object-cover
                                            transition duration-200
                                            group-hover:scale-105
                                            group-focus-visible:scale-105
                                            motion-reduce:transition-none
                                            motion-reduce:group-hover:scale-100
                                        "
                                    />

                                    {isResolving && (
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                                            <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/25 border-t-amber-400" />
                                        </div>
                                    )}
                                </div>

                                <p className="mt-2 truncate font-semibold">
                                    {item.title}
                                </p>

                                <p className="text-sm text-white/60">
                                    {[
                                        item.year,
                                        item.type === 'series' ? 'Serie' : 'Película',
                                    ].filter(Boolean).join(' · ')}
                                </p>
                            </button>
                        </li>
                    );
                })}
            </ul>

            <div className="mt-10 flex gap-3">
                <button
                    type="button"
                    onClick={onBack}
                    className="
                        flex items-center gap-2
                        cursor-pointer
                        rounded
                        bg-white px-5 py-2.5
                        font-semibold text-black
                        hover:bg-gray-200
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-sky-400
                    "
                >
                    <ArrowLeft size={18} />
                    Volver
                </button>

                <button
                    type="button"
                    onClick={onReplay}
                    className="
                        flex items-center gap-2
                        cursor-pointer
                        rounded
                        bg-white/15 px-5 py-2.5
                        font-semibold
                        hover:bg-white/25
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-sky-400
                    "
                >
                    <RotateCcw size={18} />
                    Ver de nuevo
                </button>
            </div>
        </div>
    );
}
