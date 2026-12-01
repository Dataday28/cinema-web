import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import PlayIcon from '../../assets/play.svg';
import { useMediaDetails } from '../../context/MediaDetailsContext';
import { usePlayback } from '../../context/PlaybackContext';
import { HeroBackground } from './HeroBackground';
import { useEffect, useRef, useState } from 'react';
import { usePreviewSettings } from '../../context/PreviewSettingsContext';
import { usePageVisible, usePrefersReducedMotion } from '../../hooks/useBrowserState';
import { useTouchUi } from '../../hooks/useTouchUi';
import { TrailerBackdrop } from '../media/TrailerBackdrop';

interface HeroProps {
    item: MediaItem;
    /** `true` mientras el tráiler se prepara o se reproduce. */
    onTrailerActiveChange?: (active: boolean) => void;
    /** El tráiler llegó al final. */
    onTrailerEnded?: () => void;
}

function formatRuntime(minutes: number) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return `${hours}h ${remainingMinutes}m`;
}

/** El navegador permite sonido automático si ya hubo interacción con la página. */
function canPlayWithSound(): boolean {
    const activation = (
        navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }
    ).userActivation;

    // Sin la API no se puede saber: silenciado, para que el autoplay no falle.
    return activation?.hasBeenActive ?? false;
}

export function Hero({ item, onTrailerActiveChange, onTrailerEnded }: HeroProps) {
    const { openMediaDetails, isOpen: detailsOpen } = useMediaDetails();
    const { playItem, resolvingItemId } = usePlayback();
    const isResolving = resolvingItemId === item.id;

    const { settings } = usePreviewSettings();
    const pageVisible = usePageVisible();
    const reducedMotion = usePrefersReducedMotion();

    // Con sonido por defecto ("Iniciar sin sonido" lo silencia). Si aún no ha
    // habido interacción con la página (p. ej. recarga), el navegador bloquea
    // el autoplay con sonido: se empieza silenciado para que el tráiler se vea.
    // La elección se conserva al pasar de un destacado a otro.
    const [trailerMuted, setTrailerMuted] = useState(
        () => settings.startMuted || !canPlayWithSound()
    );
    const playButtonRef = useRef<HTMLButtonElement>(null);

    const sectionRef = useRef<HTMLElement>(null);
    const [inView, setInView] = useState(true);

    useEffect(() => {
        const section = sectionRef.current;

        if (!section) return;

        const observer = new IntersectionObserver(
            ([entry]) => setInView((entry?.intersectionRatio ?? 0) >= 0.5),
            { threshold: [0, 0.5] }
        );

        observer.observe(section);

        return () => observer.disconnect();
    }, []);

    // Sin tráiler si está desactivado en Configuración, con movimiento
    // reducido, fuera de pantalla, con detalles abiertos o la pestaña oculta.
    // En pantallas táctiles tampoco (V9.4: ahorra datos y batería y evita
    // sonido inesperado al abrir la app; el tráiler sigue en los detalles).
    // En modo TV, interfaz de escritorio (V10.3).
    const canHover = !useTouchUi();
    const trailerEnabled =
        settings.autoplay && canHover && !reducedMotion && inView && !detailsOpen && pageVisible;

    return (
        <section
            ref={sectionRef}
            className="
                group/hero
                relative
                flex aspect-4/3 min-h-0 sm:aspect-auto sm:min-h-[88vh]
                w-full
                items-end px-4 pb-6 pt-20 sm:px-[4%] sm:pb-24 sm:pt-32
                text-white
                bg-cover bg-center
                overflow-hidden
                after:pointer-events-none
                after:absolute
                after:inset-0
                after:bg-[linear-gradient(to_bottom,transparent_45%,#080a0d_100%)]
                after:content-['']
            "
            // style={{
            //     backgroundImage: `
            //         linear-gradient(
            //             to bottom,
            //             rgba(8, 10, 13, 0.5) 0%,
            //             transparent 28%,
            //             transparent 52%,
            //             #080a0d 100%
            //         ),
            //         linear-gradient(
            //             to right,
            //             rgba(0, 0, 0, 0.9) 0%,
            //             rgba(0, 0, 0, 0.6) 40%,
            //             rgba(0, 0, 0, 0.1) 70%
            //         ),
            //         url("${item.backdrop}")
            //     `,
            // }}
        >
            <HeroBackground imageUrl={item.backdrop ?? ''} duration={700} />

            <TrailerBackdrop
                key={item.id}
                itemId={item.id}
                enabled={trailerEnabled}
                muted={trailerMuted}
                onToggleMute={() => setTrailerMuted((current) => !current)}
                onActiveChange={onTrailerActiveChange}
                onEnded={onTrailerEnded}
                onSoundButtonHidden={() => playButtonRef.current?.focus()}
                soundButtonClassName="bottom-20 right-4 sm:right-8 md:right-12 lg:right-16"
            />

            {/* En táctil el Hero solo muestra imagen y título (V9.4b): tocarlo
                abre los detalles, donde están Reproducir, descripción, etc. */}
            {!canHover && (
                <button
                    type="button"
                    onClick={() => openMediaDetails(item)}
                    aria-label={`Ver detalles de ${item.title}`}
                    className="absolute inset-0 z-5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"
                />
            )}

            {/* Gradiente lateral para mejorar la legibilidad */}
            <div
                className="
                    pointer-events-none
                    absolute
                    inset-0
                    z-1
                    bg-linear-to-r
                    from-black/85
                    via-black/40
                    to-transparent
                "
            />

            {/* Gradiente superior */}
            <div
                className="
                    pointer-events-none
                    absolute
                    inset-0
                    z-1
                    bg-linear-to-b
                    from-black/40
                    via-transparent
                    to-transparent
                "
            />

            <div className="relative z-10 max-w-162.5 pointer-coarse:pointer-events-none">

                {item.logo ? (
                    <img
                        src={item.logo}
                        alt={item.title}
                        className="mb-4 max-h-16 max-w-[60%] object-contain object-left sm:mb-5 sm:max-h-45 sm:max-w-150 pointer-coarse:mb-0"
                    />
                ) : (
                    <h1 className="mb-4 mt-0 max-w-[75%] text-[clamp(1.75rem,6vw,6rem)] leading-[0.95] sm:mb-5 sm:max-w-none pointer-coarse:mb-0">
                        {item.title}
                    </h1>
                )}

                <div className="mb-4.5 flex flex-wrap items-center gap-3 pointer-coarse:hidden">

                    {item.year && (
                        <span>{item.year}</span>
                    )}

                    {item.runtime && (
                        <span>
                            {formatRuntime(item.runtime)}
                        </span>
                    )}

                    {item.quality?.resolution && (
                        <span className="rounded-[3px] border border-white/70 px-1.25 py-0.5 text-xs">
                            {item.quality.resolution}
                        </span>
                    )}

                    {item.quality?.hdr && (
                        <span className="rounded-[3px] border border-white/70 px-1.25 py-0.5 text-xs">
                            {item.quality.hdr}
                        </span>
                    )}

                    {item.quality?.audio && (
                        <span>
                            {item.quality.audio}
                        </span>
                    )}

                </div>

                <div
                    className="
                        grid
                        grid-rows-[0fr]
                        opacity-0
                        transition-[grid-template-rows,opacity]
                        duration-500
                        ease-in-out

                        group-hover/hero:grid-rows-[1fr]
                        group-hover/hero:opacity-100

                        group-focus-within/hero:grid-rows-[1fr]
                        group-focus-within/hero:opacity-100

                        pointer-coarse:hidden
                    "
                >
                    <div className="min-h-0 overflow-hidden">
                        <p
                            className="
                                max-w-xl
                                pb-3
                                text-sm
                                leading-relaxed
                                text-white/80
                                md:text-base
                            "
                        >
                            {item.description}
                        </p>
                    </div>
                </div>

                {/* <p className="max-w-150 text-[1.05rem] leading-normal text-[#eee]">
                    {item.description}
                </p> */}

                <div className="mt-4 flex gap-3 sm:mt-6 pointer-coarse:hidden">

                    <button
                        ref={playButtonRef}
                        onClick={() => void playItem(item)}
                        disabled={isResolving}
                        aria-busy={isResolving}
                        className="cursor-pointer rounded-3xl border-0 bg-white px-6 py-4 text-base font-semibold text-black hover:bg-white/90 disabled:cursor-wait disabled:opacity-70"
                    >
                        <img src={PlayIcon} alt="" className="mr-2 inline h-4.5 w-4.5" />
                        {(item.progress ?? 0) > 0 ? 'Continuar' : 'Reproducir'}
                    </button>

                    <button 
                        onClick={() => openMediaDetails(item)}
                        className="cursor-pointer rounded-3xl border-0 bg-[rgba(66,65,65,0.86)] px-6 py-4 text-base font-semibold text-white hover:bg-[rgba(66,65,65,0.7)]"
                    >
                        Más info
                    </button>

                </div>

            </div>
        </section>
    );
}