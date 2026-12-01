import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import type {
    FocusEvent,
    KeyboardEvent,
} from 'react';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { MediaPreview } from './MediaPreview';
import { useMediaDetails } from '../../context/MediaDetailsContext';
import { usePlayback } from '../../context/PlaybackContext';
import { getAdjacentMediaCard, getVerticalMediaCard } from '../../utils/mediaNavegation';
import { useNavigationMode } from '../../context/NavigationModeContext';
import { useTvMode } from '../../hooks/useTvMode';
import { getRememberedRowFocus } from '../../utils/rowFocusMemory';
import { useTouchUi } from '../../hooks/useTouchUi';
import { Info } from 'lucide-react';

export type MediaCardPrimaryAction = 'details' | 'play';

interface MediaCardProps {
    item: MediaItem;
    /** Enter/Espacio: abrir detalles (por defecto) o reproducir directamente. */
    primaryAction?: MediaCardPrimaryAction;
    /** Ocupa el ancho de su celda (MediaGrid) en vez del ancho fijo de carrusel. */
    fluid?: boolean;
}

export interface PreviewPosition {
    top: number;
    left: number;
    transformOrigin: string;
}

const PREVIEW_WIDTH = 360;
const SCREEN_MARGIN = 16;

export function MediaCard({ item, primaryAction = 'details', fluid = false }: MediaCardProps) {

    const { openMediaDetails } = useMediaDetails();
    const { playItem } = usePlayback();
    const [showPreview, setShowPreview] = useState(false);
    const [previewPosition, setPreviewPosition] = useState<PreviewPosition | null>(null);
    const cardRef = useRef<HTMLElement>(null);
    const openTimeout = useRef<number | null>(null);
    const closeTimeout = useRef<number | null>(null);
    const [previewTrigger, setPreviewTrigger] = useState<'mouse' | 'keyboard'>('mouse');
    const previewRef = useRef<HTMLDivElement>(null);
    const keyboardDismissed = useRef(false);
    const playButtonRef = useRef<HTMLButtonElement>(null);
    const nextFocusTarget = useRef<HTMLElement | null>(null);
    const { mode, setNavigationMode } = useNavigationMode();
    // Modo TV (V10.2): lo que la tarjeta no resuelve con las flechas pasa a la
    // navegación espacial de la página, y entre filas se recuerda la tarjeta.
    const { isTvMode } = useTvMode();
    const modeRef = useRef(mode);
    // Pantalla táctil (V9.3) y modo TV (V10.3, decisión del usuario): sin
    // vista previa; tocar/OK = acción principal y ⓘ en "Continuar viendo".
    // La rama de escritorio (MediaPreview V2) no cambia.
    const isTouch = useTouchUi() || isTvMode;
    // Móvil (V11.1, pedido por el usuario): póster vertical en vez de la
    // imagen horizontal. Escritorio y TV siguen con la horizontal. Si el
    // título no tiene póster, se vuelve a la horizontal.
    const [posterFailed, setPosterFailed] = useState(false);
    const usePoster = useTouchUi() && !!item.poster && !posterFailed;
    const infoButtonRef = useRef<HTMLButtonElement>(null);


    useEffect(() => {
        modeRef.current = mode;
    }, [mode]);

    useEffect(() => {
        return () => {
            if (openTimeout.current) {
                window.clearTimeout(openTimeout.current);
            }

            if (closeTimeout.current) {
                window.clearTimeout(closeTimeout.current);
            }
        };
    }, []);

    // Solo usa refs y el setter: estable entre renders (V7.5). Declarada antes
    // del efecto que la usa.
    const closePreview = useCallback(() => {
        if (openTimeout.current !== null) {
            window.clearTimeout(openTimeout.current);
            openTimeout.current = null;
        }

        if (closeTimeout.current !== null) {
            window.clearTimeout(closeTimeout.current);
            closeTimeout.current = null;
        }

        setShowPreview(false);
    }, []);

    // Cerrar al perder el foco de la ventana o cambiar de pestaña.
    // Antes se volvía a registrar en cada render (sin dependencias).
    useEffect(() => {
        const handleWindowBlur = () => {
            closePreview();
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                closePreview();
            }
        };

        window.addEventListener('blur', handleWindowBlur);

        document.addEventListener(
            'visibilitychange',
            handleVisibilityChange
        );

        return () => {
            window.removeEventListener(
                'blur',
                handleWindowBlur
            );

            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange
            );
        };
    }, [closePreview]);

    function getNextFocusableElement(
        current: HTMLElement
    ): HTMLElement | null {
        const selector = [
            'a[href]',
            'button:not([disabled])',
            'input:not([disabled])',
            'select:not([disabled])',
            'textarea:not([disabled])',
            '[tabindex]:not([tabindex="-1"])',
        ].join(',');

        const elements = Array.from(
            document.querySelectorAll<HTMLElement>(selector)
        ).filter((element) => {
            return (
                element.getClientRects().length > 0 &&
                !element.closest('[aria-hidden="true"]')
            );
        });

        const currentIndex = elements.indexOf(current);

        if (currentIndex === -1) {
            return null;
        }

        return elements[currentIndex + 1] ?? null;
    }
    
    
    const handlePreviewMouseEnter = () => {
        setPreviewTrigger('mouse');
        if (closeTimeout.current) {
            window.clearTimeout(closeTimeout.current);
        }
    };

    const handlePreviewMouseLeave = () => {
        closeTimeout.current = window.setTimeout(() => {
            setShowPreview(false);
        }, 150);
    };
    

    const handleMouseEnter = () => {
        // Los móviles emulan mouseenter al tocar: ignorarlo en táctil.
        if (isTouch) return;
        if (window.innerWidth < 768) return;

        if (mode === 'keyboard') return;

        if (openTimeout.current !== null) {
            window.clearTimeout(openTimeout.current);
        }

        if (closeTimeout.current !== null) {
            window.clearTimeout(closeTimeout.current);
        }

        openTimeout.current = window.setTimeout(() => {
            openTimeout.current = null;

            if (modeRef.current !== 'mouse') return;
            if (!cardRef.current) return;
            if (document.hidden) return;

            updatePreviewPosition();

            setPreviewTrigger('mouse');
            setShowPreview(true);
        }, 400);
    };
    
    const handleMouseLeave = () => {
        if (openTimeout.current) {
            window.clearTimeout(openTimeout.current);
        }

        closeTimeout.current = window.setTimeout(() => {
            setShowPreview(false);
        }, 200);
    };

    const handleCardFocus = () => {
        // Tocar una tarjeta también la enfoca: en táctil no abrir la vista
        // previa "de teclado" (era el comportamiento raro en móvil).
        if (isTouch) return;

        setNavigationMode('keyboard');

        if (keyboardDismissed.current) return;

        if (openTimeout.current !== null) {
            window.clearTimeout(openTimeout.current);
        }

        if (closeTimeout.current !== null) {
            window.clearTimeout(closeTimeout.current);
        }

        updatePreviewPosition();
        setPreviewTrigger('keyboard');
        setShowPreview(true);
    };

    const handleCardBlur = (event: FocusEvent<HTMLElement>) => {
        const next = event.relatedTarget;

        if (
            next instanceof Node &&
            previewRef.current?.contains(next)
        ) {
            return;
        }

        if (closeTimeout.current !== null) {
            window.clearTimeout(closeTimeout.current);
        }

        closeTimeout.current = window.setTimeout(() => {
            const active = document.activeElement;

            if (
                active !== cardRef.current &&
                !previewRef.current?.contains(active)
            ) {
                setShowPreview(false);
            }
        }, 0);
    };

    /** Enter/Espacio en cualquier dispositivo y toque en pantallas táctiles. */
    const runPrimaryAction = () => {
        closePreview();

        if (primaryAction === 'play') {
            void playItem(item);
        } else {
            openMediaDetails(item);
        }
    };

    const openDetails = () => {
        closePreview();
        openMediaDetails(item);
    };

    const handleCardKeyDown = (
        event: KeyboardEvent<HTMLElement>
    ) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();

            runPrimaryAction();
            return;
        }

        if (event.target !== event.currentTarget) {
            return;
        }

        const arrowMoves: Partial<Record<string, () => boolean>> = {
            ArrowRight: () => navigateToAdjacentCard('right'),
            ArrowLeft: () => navigateToAdjacentCard('left'),
            ArrowDown: () => navigateToVerticalCard('down'),
            // En TV, ⓘ ("Continuar viendo") está encima de la tarjeta: se
            // llega con arriba y abajo vuelve a la tarjeta.
            ArrowUp: () => focusInfoButton() || navigateToVerticalCard('up'),
        };

        const arrowMove = arrowMoves[event.key];

        if (arrowMove) {
            const moved = arrowMove();

            // En TV, sin tarjeta en esa dirección decide TvSpatialNavigation.
            if (moved || !isTvMode) {
                event.preventDefault();
                event.stopPropagation();
            }
            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();

            keyboardDismissed.current = true;
            setShowPreview(false);
            return;
        }

        if (
            event.key === 'Tab' &&
            !event.shiftKey &&
            showPreview
        ) {
            const playButton = playButtonRef.current;

            if (playButton) {
                event.preventDefault();
                playButton.focus();
            }
        }
    };

    const handleCardBlurCapture = () => {
        keyboardDismissed.current = false;
    };

    const updatePreviewPosition = () => {
        if (!cardRef.current) return;

        const rect = cardRef.current.getBoundingClientRect();

        const naturalCenterLeft = rect.left + rect.width / 2;
        const halfPreview = PREVIEW_WIDTH / 2;

        const minLeft = halfPreview + SCREEN_MARGIN;
        const maxLeft = Math.max(
            minLeft,
            window.innerWidth - halfPreview - SCREEN_MARGIN
        );

        const left = Math.max(
            minLeft,
            Math.min(naturalCenterLeft, maxLeft)
        );

        let transformOrigin = 'origin-center';

        if (naturalCenterLeft < minLeft) {
            transformOrigin = 'origin-left';
        } else if (naturalCenterLeft > maxLeft) {
            transformOrigin = 'origin-right';
        }

        setPreviewPosition({
            top: rect.top + rect.height / 2 + window.scrollY,
            left: left + window.scrollX,
            transformOrigin,
        });
    };

    const handleExitPreview = () => {
        if (!cardRef.current) return;

        nextFocusTarget.current =
            getNextFocusableElement(cardRef.current);

        keyboardDismissed.current = true;
        setShowPreview(false);

        const nextElement = nextFocusTarget.current;

        if (nextElement) {
            nextElement.focus();
        }
    };

    const navigateToAdjacentCard = (
        direction: 'left' | 'right'
    ): boolean => {
        if (!cardRef.current) return false;

        const target = getAdjacentMediaCard(
            cardRef.current,
            direction
        );

        return focusMediaCard(target);
    };

    const navigateToVerticalCard = (
        direction: 'up' | 'down'
    ): boolean => {
        if (!cardRef.current) return false;

        const target = getVerticalMediaCard(
            cardRef.current,
            direction,
            isTvMode ? getRememberedRowFocus : undefined
        );

        return focusMediaCard(target);
    };

    const focusInfoButton = (): boolean => {
        const button = infoButtonRef.current;

        if (!isTvMode || !button) return false;

        button.focus();
        return true;
    };

    const handleInfoKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (isTvMode && event.key === 'ArrowDown') {
            event.preventDefault();
            event.stopPropagation();
            cardRef.current?.focus();
        }
    };

    /** true si había tarjeta a la que moverse. */
    const focusMediaCard = (
        target: HTMLElement | null
    ): boolean => {
        if (!target) return false;

        if (openTimeout.current !== null) {
            window.clearTimeout(openTimeout.current);
            openTimeout.current = null;
        }

        if (closeTimeout.current !== null) {
            window.clearTimeout(closeTimeout.current);
            closeTimeout.current = null;
        }

        keyboardDismissed.current = true;
        setShowPreview(false);

        target.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'nearest',
        });

        target.focus({
            preventScroll: true,
        });

        return true;
    };

    // "Continuar viendo" en táctil: tocar reproduce y ⓘ abre los detalles.
    // El botón va fuera del <article role="button"> (sin controles anidados).
    const showInfoButton = isTouch && primaryAction === 'play';

    const card = (
        <article
            ref={cardRef}
            onClick={isTouch ? runPrimaryAction : undefined}
            tabIndex={0}
            role="button"
            aria-label={
                primaryAction === 'play'
                    ? `Continuar ${item.title}`
                    : `Ver detalles de ${item.title}`
            }
            aria-haspopup={isTouch ? undefined : 'true'}
            aria-expanded={isTouch ? undefined : showPreview}
            onFocus={handleCardFocus}
            onBlur={handleCardBlur}
            onBlurCapture={handleCardBlurCapture}
            onKeyDown={handleCardKeyDown}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            data-media-card="true"
            data-media-id={item.id}
            onPointerDown={(event) => {
                if (event.pointerType === 'mouse') {
                    setNavigationMode('mouse');
                }
            }}
            className={`
                relative
                ${fluid
                    // scroll-mt: que el Navbar fijo no tape la tarjeta al navegar con flechas.
                    ? 'w-full scroll-mt-28 scroll-mb-8'
                    // Póster (móvil): ~3 visibles y la siguiente asomando.
                    : usePoster
                        ? 'w-[30vw] sm:w-40 md:w-44'
                    // Móvil: ~1,5 tarjetas visibles (antes 75vw: una sola, sin
                    // pista de que la fila se desliza).
                    : 'w-[62vw] sm:w-70 md:w-[320px] lg:w-69'
                }
                shrink-0 cursor-pointer

                transition-all duration-200
                motion-reduce:transition-none

                focus:outline-none
                focus-visible:z-20
                focus-visible:scale-[1.04]
                focus-visible:ring-[3px]
                focus-visible:ring-sky-400
                focus-visible:ring-offset-4
                focus-visible:ring-offset-[#101010]

                ${showPreview && previewTrigger === 'mouse'
                    ? 'opacity-0'
                    : 'opacity-100'
                }
            `}
        >

            <div
                className={`
                    relative
                    overflow-hidden
                    bg-[#181818]
                    ${usePoster ? 'aspect-2/3 rounded-xl' : 'aspect-video rounded-2xl'}
                `}
            >
                <img
                    src={usePoster ? item.poster : item.landscape}
                    onError={usePoster ? () => setPosterFailed(true) : undefined}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"

                    className="
                        h-full
                        w-full
                        object-cover
                        transition-transform
                        duration-200
                        hover:scale-105
                    "
                />

                {item.progress !== undefined &&
                    item.progress > 0 && (

                        <div
                            className="
                                absolute
                                bottom-0
                                left-0
                                right-0
                                h-1.5
                                overflow-hidden
                                rounded-full
                                bg-white/30
                                "
                        >
                            <div
                                className="h-full bg-white"
                                style={{
                                    width: `${item.progress}%`,
                                }}
                            />
                        </div>

                    )}

            </div>

            {/* <h3 className="mt-2 text-sm font-medium text-white">
                {item.title}
            </h3> */}

            {showPreview && previewPosition && (
                <MediaPreview
                    key={item.id}
                    item={item}
                    position={previewPosition}
                    trigger={previewTrigger}
                    previewRef={previewRef}
                    playButtonRef={playButtonRef}
                    onClose={() => {
                        keyboardDismissed.current = true;
                        setShowPreview(false);
                        cardRef.current?.focus();
                    }}
                    onExitForward={handleExitPreview}
                    onMouseEnter={handlePreviewMouseEnter}
                    onMouseLeave={handlePreviewMouseLeave}
                    onDismiss={closePreview}
                />
            )}

        </article>
    );

    if (!showInfoButton) {
        return card;
    }

    return (
        <div className={`relative shrink-0 ${fluid ? 'w-full' : ''}`}>
            {card}

            <button
                ref={infoButtonRef}
                type="button"
                onClick={openDetails}
                onKeyDown={handleInfoKeyDown}
                aria-label={`Ver detalles de ${item.title}`}
                className="
                    absolute right-1.5 top-1.5 z-10
                    flex h-11 w-11
                    cursor-pointer
                    items-center justify-center
                    rounded-full
                    text-white
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-sky-400
                "
            >
                {/* Círculo visible pequeño; el área táctil es de 44 px. */}
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm">
                    <Info aria-hidden="true" size={18} />
                </span>
            </button>
        </div>
    );
}