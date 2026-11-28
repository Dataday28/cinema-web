import { createPortal } from 'react-dom';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useMediaDetails } from '../../context/MediaDetailsContext';
import { MediaDetailsHero } from './MediaDetailsHero';
import { SeriesDetails } from './SeriesDetails';
import { useMediaDetailsData } from '../../hooks/useMediaDetailsData';
import { usePlayTarget } from '../../hooks/usePlayTarget';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';
import type { MediaDetailsData } from '../../types/media';

const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

export function MediaDetails() {
    const {
        selectedItem,
        isOpen,
        closeMediaDetails,
    } = useMediaDetails();

    const {
        details,
        isLoading,
        error,
        retry,
    } = useMediaDetailsData(
        selectedItem?.id
    );

    useRetryOnReconnect(retry, error !== null);

    const dialogRef = useRef<HTMLDivElement>(null);
    const playButtonRef = useRef<HTMLButtonElement>(null);

    // `details` es la serie/película completa. Si se abrió desde un episodio
    // (p. ej. "Continuar viendo"), conservar ese episodio para Play.
    const heroItem: MediaDetailsData | null =
        !selectedItem
            ? null
            : !details
                ? selectedItem
                : selectedItem.episodeId
                    ? {
                        ...details,
                        episodeId: selectedItem.episodeId,
                        seasonNumber: selectedItem.seasonNumber,
                        episodeNumber: selectedItem.episodeNumber,
                        progress: selectedItem.progress,
                        type: selectedItem.type,
                    }
                    : details;

    // Un solo cálculo compartido por el botón principal y la lista de episodios.
    const playTarget = usePlayTarget(heroItem);

    useEffect(() => {
        if (!isOpen) return;

        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    // Al abrir: guardar el foco previo y llevarlo a "Reproducir".
    // Al cerrar: devolverlo a donde estaba (tarjeta, botón "Más info"…).
    useEffect(() => {
        if (!isOpen) return;

        const previouslyFocused =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;

        (playButtonRef.current ?? dialogRef.current)?.focus({ preventScroll: true });

        return () => {
            if (previouslyFocused?.isConnected) {
                previouslyFocused.focus({ preventScroll: true });
            }
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') {
                closeMediaDetails();
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener(
                'keydown',
                handleKeyDown
            );
        };
    }, [isOpen, closeMediaDetails]);

    // Mantener Tab / Shift+Tab dentro del modal.
    const handleDialogKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Tab' || !dialogRef.current) {
            return;
        }

        const focusable = Array.from(
            dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((element) => element.getClientRects().length > 0);

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (!first || !last) {
            event.preventDefault();
            return;
        }
        const active = document.activeElement;

        if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first.focus();
        }
    };

    if (!isOpen || !selectedItem || !heroItem) {
        return null;
    }

    const isSeries =
        selectedItem.type === 'series' || selectedItem.type === 'episode';

    return createPortal(
        <div
            className="
                fixed inset-0 z-200
                overflow-y-auto
                bg-black/75
                px-4 py-10
                backdrop-blur-sm
            "
            onClick={closeMediaDetails}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                tabIndex={-1}
                aria-label={heroItem.title}
                onKeyDown={handleDialogKeyDown}
                className="
                    relative
                    mx-auto
                    max-w-5xl
                    overflow-hidden
                    rounded-xl
                    bg-[#181818]
                    text-white
                    shadow-2xl
                    "
                onClick={(event) => event.stopPropagation()}
            >
                <button
                    type="button"
                    aria-label="Cerrar detalles"
                    onClick={closeMediaDetails}
                    className="
                        absolute right-4 top-4 z-50
                        flex h-10 w-10
                        pointer-coarse:h-11 pointer-coarse:w-11
                        items-center justify-center
                        rounded-full
                        bg-[#181818]
                        text-xl
                        transition
                        hover:bg-[#333]
                        cursor-pointer
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-sky-400
                    "
                >
                    ✕
                </button>

                {isLoading && (
                    <div
                        className="
                            absolute
                            left-0
                            right-0
                            top-0
                            z-50
                            h-0.5
                            animate-pulse
                            bg-white/70
                            "
                    />
                )}

                <MediaDetailsHero
                    item={heroItem}
                    playTarget={playTarget}
                    playButtonRef={playButtonRef}
                />

                {/* Se muestra lo que ya se tenía (tarjeta); solo falta la información completa. */}
                {error && (
                    <div
                        role="alert"
                        className="mx-8 mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md bg-red-500/10 px-4 py-3 text-sm text-red-200"
                    >
                        <span>
                            No se pudo cargar toda la información. {error}
                        </span>

                        <button
                            type="button"
                            onClick={retry}
                            className="cursor-pointer rounded bg-white/15 px-3 py-1.5 font-semibold text-white hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {isSeries && (
                    <SeriesDetails
                        series={selectedItem}
                        preferredSeasonNumber={playTarget?.seasonNumber}
                        highlightEpisodeId={playTarget?.itemId}
                    />
                )}

                {details?.directors &&
                    details.directors.length > 0 && (
                        <p className="px-8 pb-4 text-sm">
                            <span className="text-gray-500">
                                Dirección:{' '}
                            </span>

                            {details.directors
                                .map(
                                    (person) => person.name
                                )
                                .join(', ')}
                        </p>
                    )}

                {details?.studios &&
                    details.studios.length > 0 && (
                        <p className="px-8 pb-8 text-sm">
                            <span className="text-gray-500">
                                Estudio:{' '}
                            </span>

                            {details.studios.join(', ')}
                        </p>
                    )}

            </div>
        </div>,
        document.body
    );
}
