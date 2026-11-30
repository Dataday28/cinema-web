import { useTouchUi } from '../../hooks/useTouchUi';

interface SkeletonMediaRowProps {
    count?: number;
}

/**
 * Fila de carga con la misma forma que `MediaRow` + `MediaCard`: pósters 2:3
 * en móvil (V11.1) e imágenes 16:9 en escritorio y TV, con los mismos anchos,
 * márgenes y separación, para que no haya salto al aparecer el contenido.
 */
export function SkeletonMediaRow({ count = 8 }: SkeletonMediaRowProps) {
    const posters = useTouchUi();

    const cardClass = posters
        ? 'aspect-2/3 w-[30vw] rounded-xl sm:w-40 md:w-44'
        : 'aspect-video w-[62vw] rounded-2xl sm:w-70 md:w-[320px] lg:w-69';

    return (
        <section aria-hidden="true" className="mb-6 md:mb-8">
            <div className="mb-2 h-6 w-44 animate-pulse rounded bg-white/8 mx-4 sm:mx-8 md:mb-3 md:mx-12 lg:mx-16" />

            <div className="flex gap-3 overflow-hidden px-4 sm:px-8 md:px-12 lg:px-16">
                {Array.from({ length: count }, (_, index) => (
                    <div
                        key={index}
                        className={`${cardClass} shrink-0 animate-pulse bg-white/8`}
                    />
                ))}
            </div>
        </section>
    );
}
