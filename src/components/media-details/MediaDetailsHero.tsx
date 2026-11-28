import { useState, type RefObject } from 'react';
import { usePreviewSettings } from '../../context/PreviewSettingsContext';
import { usePageVisible } from '../../hooks/useBrowserState';
import { TrailerBackdrop } from '../media/TrailerBackdrop';
import type { MediaDetailsData } from '../../types/media';
import PlayIcon from '../../assets/play.svg';
import { Check } from 'lucide-react';
import PlusIcon from '../../assets/plus.png';
import { usePlayback } from '../../context/PlaybackContext';
import { useFavorites } from '../../hooks/useFavorites';
import { getPlayLabel, type PlayTarget } from '../../services/jellyfin/playTarget';

interface MediaDetailsHeroProps {
    item: MediaDetailsData;
    /** Resuelto en MediaDetails (compartido con la lista de episodios). */
    playTarget: PlayTarget | null;
    playButtonRef?: RefObject<HTMLButtonElement | null>;
}

const iconButtonClass = `
    flex h-9 w-9
    pointer-coarse:h-11 pointer-coarse:w-11
    items-center justify-center
    rounded-full
    border border-gray-400
    text-2xl
    transition
    hover:border-white
    cursor-pointer
    focus:outline-none
    focus-visible:ring-2
    focus-visible:ring-sky-400
`;

function Badge({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <span className="rounded border border-gray-500 px-1.5">
            {children}
        </span>
    );
}

function formatRuntime(minutes: number) {
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;

    return `${hours}h ${remaining}m`;
}

export function MediaDetailsHero({
    item,
    playTarget,
    playButtonRef,
}: MediaDetailsHeroProps) {
    const { play, playItem, resolvingItemId } = usePlayback();
    const isResolving = resolvingItemId === item.id;

    const { isFavorite, toggleFavorite, isPending } = useFavorites();
    const inMyList = isFavorite(item);
    const isFavoritePending = isPending(item);

    // Detalles se abre con un clic: el sonido sigue la preferencia
    // "Iniciar sin sonido" de Configuración.
    const { settings } = usePreviewSettings();
    const pageVisible = usePageVisible();
    const [trailerMuted, setTrailerMuted] = useState(settings.startMuted);

    const handlePlay = () => {
        if (playTarget) {
            play(playTarget.itemId);
        } else {
            void playItem(item);
        }
    };

    return (
        <>
            <div
                className="
                    relative
                    aspect-16/7
                    overflow-hidden
                    bg-cover
                    bg-center
                    "
                style={{
                    backgroundImage: `url("${item.backdrop ?? item.image
                        }")`,
                }}
            >
                {/* `item.id` es la serie también en episodios: sus tráileres. */}
                <TrailerBackdrop
                    key={item.id}
                    itemId={item.id}
                    enabled={settings.autoplay && pageVisible}
                    muted={trailerMuted}
                    onToggleMute={() => setTrailerMuted((current) => !current)}
                    announce
                    onSoundButtonHidden={() => playButtonRef?.current?.focus()}
                    soundButtonClassName="bottom-8 right-8"
                />

                <div
                    className="
                        absolute inset-0
                        bg-linear-to-t
                        from-[#181818]
                        via-transparent
                        to-black/20
                    "
                />

                <div
                    className="
                        absolute
                        bottom-8 left-8
                        max-w-lg
                    "
                >
                    {item.logo ? (
                        <img
                            src={item.logo}
                            alt={item.title}
                            className="
                                mb-6
                                max-h-32
                                max-w-sm
                                object-contain
                                object-left
                            "
                        />
                    ) : (
                        <h1 className="mb-6 text-4xl font-bold">
                            {item.title}
                        </h1>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            ref={playButtonRef}
                            type="button"
                            onClick={handlePlay}
                            disabled={isResolving}
                            aria-busy={isResolving}
                            className="
                                rounded-md
                                bg-white
                                px-6 py-3
                                font-semibold
                                text-black
                                transition
                                hover:bg-gray-200
                                cursor-pointer
                                disabled:cursor-wait
                                disabled:opacity-70
                                focus:outline-none
                                focus-visible:ring-2
                                focus-visible:ring-sky-400
                                focus-visible:ring-offset-2
                                focus-visible:ring-offset-[#181818]
                            "
                        >
                            <img src={PlayIcon} alt="" className="mr-2 inline h-4.5 w-4.5" />
                            {getPlayLabel(playTarget)}
                        </button>

                        {playTarget?.progress !== undefined && playTarget.progress > 0 && (
                            <div
                                className="h-1 w-24 overflow-hidden rounded bg-white/30"
                                aria-label={`Visto ${playTarget.progress}%`}
                            >
                                <div
                                    className="h-full bg-red-600"
                                    style={{ width: `${playTarget.progress}%` }}
                                />
                            </div>
                        )}

                        {/* "Mi lista" = favoritos de Jellyfin. El antiguo botón de corazón se
                            retiró: hacía lo mismo (ver hallazgo 36). */}
                        <button
                            type="button"
                            onClick={() => void toggleFavorite(item)}
                            // Sin `disabled` para no perder el foco (trampa de Tab del diálogo).
                            aria-busy={isFavoritePending}
                            aria-pressed={inMyList}
                            aria-label={inMyList ? 'Quitar de Mi lista' : 'Añadir a Mi lista'}
                            title={inMyList ? 'Quitar de Mi lista' : 'Añadir a Mi lista'}
                            className={`${iconButtonClass} ${isFavoritePending ? 'cursor-wait opacity-70' : ''}`}
                        >
                            {inMyList
                                ? <Check aria-hidden="true" className="h-4.5 w-4.5" />
                                : <img src={PlusIcon} alt="" className="h-4.5 w-4.5" />
                            }
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid gap-8 px-8 pb-8 md:grid-cols-[2fr_1fr]">

                <div>
                    <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-gray-300">

                        {item.year && (
                            <span>{item.year}</span>
                        )}

                        {item.officialRating && (
                            <Badge>
                                {item.officialRating}
                            </Badge>
                        )}

                        {item.type === 'movie' && item.runtime && (
                            <span>{formatRuntime(item.runtime)}</span>
                        )}

                        {item.rating !== undefined && (
                            <span aria-label={`Valoración ${item.rating.toFixed(1)} de 10`}>
                                ★ {item.rating.toFixed(1)}
                            </span>
                        )}

                        {item.quality?.resolution && (
                            <Badge>
                                {item.quality.resolution}
                            </Badge>
                        )}

                        {item.quality?.hdr && (
                            <Badge>
                                {item.quality.hdr}
                            </Badge>
                        )}

                    </div>

                    {item.tagline && (
                        <p className="mb-3 text-lg italic text-gray-300">
                            {item.tagline}
                        </p>
                    )}

                    <p className="leading-relaxed text-gray-200">
                        {item.description}
                    </p>
                </div>

                <div className="space-y-2 text-sm">

                {item?.cast &&
                    item.cast.length > 0 && (
                        <p>
                            <span className="text-gray-500">
                                Elenco:{' '}
                            </span>

                            {item.cast
                                .filter(
                                    (person) =>
                                        person.type === 'Actor'
                                )
                                .slice(0, 5)
                                .map(
                                    (person) => person.name
                                )
                                .join(', ')}
                        </p>
                    )}

                    {item.genres && item.genres.length > 0 && (
                        <p>
                            <span className="text-gray-500">
                                Géneros:{' '}
                            </span>

                            {item.genres.join(', ')}
                        </p>
                    )}

                    {item.director && (
                        <p>
                            <span className="text-gray-500">
                                Director:{' '}
                            </span>

                            {item.director}
                        </p>
                    )}

                </div>
            </div>
        </>
    );
}