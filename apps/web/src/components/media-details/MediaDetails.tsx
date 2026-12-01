import { createPortal } from 'react-dom';
import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCanHover } from '../../hooks/useBrowserState';
import { useTvMode } from '../../hooks/useTvMode';
import { hasDetailsHistoryEntry, withDetailsHistoryEntry } from '../../utils/detailsHistory';
import { useMediaDetails } from '../../context/MediaDetailsContext';
import { MediaDetailsHero } from './MediaDetailsHero';
import { SeriesDetails } from './SeriesDetails';
import { useMediaDetailsData } from '../../hooks/useMediaDetailsData';
import { usePlayTarget } from '../../hooks/usePlayTarget';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';
import type { MediaDetailsData } from '@jellyfin-cinema/core/types/media';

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

    // --- Atrás de Android cierra los detalles (V9.4, solo táctil) -----------
    // Al abrir se añade una entrada de historial marcada; Atrás la quita y
    // eso cierra el modal. Si se cierra con ✕/Escape, se quita la entrada con
    // navigate(-1). Reproducir la reemplaza (PlaybackContext) para que Atrás
    // desde el reproductor vuelva directamente a la página.
    const isTouch = !useCanHover();
    // En TV, Atrás del mando suele retroceder en el historial (V10.1).
    const { isTvMode } = useTvMode();
    const usesHistoryEntry = isTouch || isTvMode;
    const location = useLocation();
    const navigate = useNavigate();
    const onDetailsEntry = hasDetailsHistoryEntry(location.state);
    const ownsHistoryEntry = useRef(false);

    // Debe ir antes del efecto que añade la entrada: en el render en que se
    // abre, la entrada aún no existe y no hay que cerrar.
    useEffect(() => {
        if (isOpen && ownsHistoryEntry.current && !onDetailsEntry) {
            ownsHistoryEntry.current = false;
            closeMediaDetails();
        }
    }, [isOpen, onDetailsEntry, closeMediaDetails]);

    const pushDetailsEntry = useEffectEvent(() => {
        if (!hasDetailsHistoryEntry(location.state)) {
            navigate(
                { pathname: location.pathname, search: location.search, hash: location.hash },
                { state: withDetailsHistoryEntry(location.state) }
            );
        }

        ownsHistoryEntry.current = true;
    });

    const popDetailsEntry = useEffectEvent(() => {
        ownsHistoryEntry.current = false;

        // Si se cerró al reproducir, `play()` ya reemplazó la entrada por
        // /watch (el router actualiza `location` en una transición, así que
        // aquí aún puede verse la de detalles). Retroceder sacaría del
        // reproductor: solo se hace si el navegador sigue en esa misma URL.
        const stillOnDetailsUrl =
            window.location.pathname === location.pathname &&
            window.location.search === location.search;

        if (stillOnDetailsUrl && hasDetailsHistoryEntry(location.state)) {
            navigate(-1);
        }
    });

    useEffect(() => {
        if (!usesHistoryEntry) return;

        if (isOpen) {
            pushDetailsEntry();
        } else if (ownsHistoryEntry.current) {
            popDetailsEntry();
        }
    }, [isOpen, usesHistoryEntry]);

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
            data-details-overlay
            className="
                fixed inset-0 z-200
                overflow-y-auto
                overscroll-contain
                bg-black/75
                sm:px-4 sm:py-10
                backdrop-blur-sm
            "
            onClick={closeMediaDetails}
        >
            {/* Móvil (< sm): a pantalla completa, sin bordes redondeados.
                overflow-clip (no hidden): recorta igual pero permite el
                botón de cerrar `sticky`. */}
            <div
                ref={dialogRef}
                data-details-dialog
                role="dialog"
                aria-modal="true"
                tabIndex={-1}
                aria-label={heroItem.title}
                onKeyDown={handleDialogKeyDown}
                className="
                    relative
                    mx-auto
                    min-h-full
                    max-w-5xl
                    overflow-clip
                    bg-[#181818]
                    text-white
                    shadow-2xl
                    sm:min-h-0
                    sm:rounded-xl
                    "
                onClick={(event) => event.stopPropagation()}
            >
                {/* En móvil el ✕ queda fijo arriba al desplazar (y respeta la
                    muesca); en escritorio, en la esquina como antes. */}
                <div className="relative z-50 h-0 max-sm:sticky max-sm:top-0">
                <button
                    type="button"
                    aria-label="Cerrar detalles"
                    onClick={closeMediaDetails}
                    className="
                        absolute right-4 top-4 z-50
                        max-sm:top-[calc(1rem+env(safe-area-inset-top))]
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
                </div>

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
                        className="mx-4 mb-6 flex sm:mx-8 flex-wrap items-center justify-between gap-3 rounded-md bg-red-500/10 px-4 py-3 text-sm text-red-200"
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
                        <p className="px-4 pb-4 text-sm sm:px-8">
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
                        <p className="px-4 pb-8 text-sm sm:px-8">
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
