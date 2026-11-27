import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { MediaItem } from '../../types/media';
import { Hero } from './Hero';

interface HeroCarouselProps {
    items: MediaItem[];
    interval?: number;
}

export function HeroCarousel({
    items,
    interval = 8000,
}: HeroCarouselProps) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    // Mientras el tráiler del destacado se prepara o se ve, no se avanza solo.
    const [trailerActive, setTrailerActive] = useState(false);

    const total = items.length;

    // Lista nueva → volver al primero (ajuste durante el render, sin efecto).
    const [currentItems, setCurrentItems] = useState(items);

    if (currentItems !== items) {
        setCurrentItems(items);
        setActiveIndex(0);
    }

    useEffect(() => {
        if (isPaused || trailerActive || total <= 1) return;

        const timer = window.setInterval(() => {
            setActiveIndex((current) =>
                (current + 1) % total
            );
        }, interval);

        return () => window.clearInterval(timer);
    }, [isPaused, trailerActive, total, interval]);

    // Al terminar el tráiler se pasa al siguiente (salvo con el ratón o el
    // foco encima: entonces sigue el intervalo normal al salir).
    const handleTrailerEnded = () => {
        if (isPaused || total <= 1) return;

        setActiveIndex((current) => (current + 1) % total);
    };

    const goTo = (index: number) => {
        setActiveIndex(
            (index + total) % total
        );
    };

    // Si la lista se acortó, nunca pasar `undefined` al Hero.
    const activeItem = items[activeIndex] ?? items[0];

    if (!activeItem) return null;

    return (
        <section
            aria-label="Contenido destacado"
            className="group relative"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusCapture={() => setIsPaused(true)}
            onBlurCapture={(event) => {
                if (
                    !event.currentTarget.contains(
                        event.relatedTarget as Node | null
                    )
                ) {
                    setIsPaused(false);
                }
            }}
        >
            <Hero
                item={activeItem}
                onTrailerActiveChange={setTrailerActive}
                onTrailerEnded={handleTrailerEnded}
            />

            {total > 1 && (
                <>
                    <button
                        type="button"
                        onClick={() => goTo(activeIndex - 1)}
                        aria-label="Destacado anterior"
                        className="
                            absolute
                            left-4
                            top-1/2
                            z-20
                            -translate-y-1/2
                            rounded-full
                            bg-black/40
                            p-3
                            text-white
                            opacity-0
                            transition-opacity
                            hover:bg-black/70
                            focus-visible:opacity-100
                            group-hover:opacity-100
                            max-md:opacity-100
                        "
                    >
                        <ChevronLeft size={24} />
                    </button>

                    <button
                        type="button"
                        onClick={() => goTo(activeIndex + 1)}
                        aria-label="Siguiente destacado"
                        className="
                            absolute
                            right-4
                            top-1/2
                            z-20
                            -translate-y-1/2
                            rounded-full
                            bg-black/40
                            p-3
                            text-white
                            opacity-0
                            transition-opacity
                            hover:bg-black/70
                            focus-visible:opacity-100
                            group-hover:opacity-100
                            max-md:opacity-100
                        "
                    >
                        <ChevronRight size={24} />
                    </button>

                    <div
                        className="
                            absolute
                            bottom-12
                            right-4
                            z-20
                            flex
                            gap-2
                            sm:right-8
                            md:right-12
                            lg:right-16
                        "
                        aria-label="Seleccionar contenido destacado"
                    >
                        {items.map((item, index) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => goTo(index)}
                                aria-label={`Mostrar destacado ${index + 1}: ${item.title}`}
                                aria-current={
                                    index === activeIndex
                                        ? 'true'
                                        : undefined
                                }
                                className={`
                                    h-1.5
                                    cursor-pointer
                                    rounded-full
                                    transition-all
                                    duration-300
                                    ${index === activeIndex
                                        ? 'w-8 bg-white'
                                        : 'w-2 bg-white/40 hover:bg-white/70'
                                    }
                                `}
                            />
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}