import { SkeletonMediaRow } from './SkeletonMediaRow';

/**
 * Hero cargando con las mismas medidas que `Hero`: 4:3 en móvil y casi toda
 * la pantalla desde `sm`. En táctil el Hero solo muestra el título, así que
 * la descripción y los botones se ocultan igual (`pointer-coarse:`).
 */
function SkeletonHero() {
    return (
        <div
            className="
                relative
                flex aspect-4/3 min-h-0 sm:aspect-auto sm:min-h-[88vh]
                w-full
                items-end px-4 pb-6 pt-20 sm:px-[4%] sm:pb-24 sm:pt-32
                overflow-hidden
                bg-white/4
            "
        >
            <div
                className="
                    absolute
                    inset-0
                    animate-pulse
                    bg-linear-to-r
                    from-white/3
                    via-white/6
                    to-transparent
                "
            />

            <div className="relative w-full max-w-xl space-y-5">
                <div className="h-10 w-3/4 animate-pulse rounded-md bg-white/10 sm:h-14" />

                <div className="space-y-3 pointer-coarse:hidden">
                    <div className="h-3 w-full animate-pulse rounded bg-white/[0.07]" />
                    <div className="h-3 w-5/6 animate-pulse rounded bg-white/[0.07]" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-white/[0.07]" />
                </div>

                <div className="flex gap-3 pt-3 pointer-coarse:hidden">
                    <div className="h-11 w-36 animate-pulse rounded-md bg-white/12" />
                    <div className="h-11 w-36 animate-pulse rounded-md bg-white/[0.07]" />
                </div>
            </div>

            <div
                className="
                    absolute
                    inset-x-0
                    bottom-0
                    h-40
                    bg-linear-to-t
                    from-[#080a0d]
                    to-transparent
                "
            />
        </div>
    );
}

export function HomeSkeleton() {
    return (
        <main
            className="min-h-screen bg-[#080a0d]"
            aria-busy="true"
            aria-label="Cargando contenido de inicio"
        >
            <span className="sr-only">
                Cargando biblioteca...
            </span>

            <SkeletonHero />

            {/* Mismo contenedor que las filas reales de Inicio. */}
            <div className="relative z-10 -mt-6 space-y-8 px-3 pb-16">
                <SkeletonMediaRow />
                <SkeletonMediaRow />
                <SkeletonMediaRow />
                <SkeletonMediaRow />
            </div>
        </main>
    );
}
