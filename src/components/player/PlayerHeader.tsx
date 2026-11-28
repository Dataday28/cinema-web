import {
    ArrowLeft
} from 'lucide-react';

interface PlayerHeaderProps {
    title: string;
    subtitle?: string;

    visible: boolean;

    onBack: () => void;
}

export function PlayerHeader({
    title,
    subtitle,
    visible,
    onBack,
}: PlayerHeaderProps) {
    return (
        <div
            className={`
                absolute
                inset-x-0
                top-0
                z-30

                flex
                items-center
                gap-4
                pointer-coarse:gap-2

                bg-linear-to-b
                from-black/80
                via-black/30
                to-transparent

                pl-[max(1.5rem,env(safe-area-inset-left))]
                pr-[max(1.5rem,env(safe-area-inset-right))]
                pb-20
                pt-[max(1.5rem,env(safe-area-inset-top))]
                pointer-coarse:pb-12
                pointer-coarse:pt-[max(0.75rem,env(safe-area-inset-top))]

                transition-all
                duration-300

                ${visible
                    ? 'translate-y-0 opacity-100'
                    : '-translate-y-3 pointer-events-none opacity-0'
                }
            `}
        >
            <button
                type="button"
                onClick={
                    onBack
                }
                className="
                    flex
                    h-11
                    w-11
                    shrink-0
                    items-center
                    justify-center
                    rounded-full
                    text-white
                    transition
                    hover:bg-white/15
                    cursor-pointer
                    pointer-coarse:h-10
                    pointer-coarse:w-10
                    pointer-coarse:[&>svg]:size-7
                "
                aria-label="Volver"
            >
                <ArrowLeft
                    size={38}
                />
            </button>

            <div className="min-w-0">
                <h1
                    className="
                        truncate
                        text-4xl
                        font-semibold
                        pointer-coarse:text-lg
                        text-white
                    "
                >
                    {title}
                </h1>

                {subtitle && (
                    <p
                        className="
                            mt-0.5
                            truncate
                            text-2xl
                            text-white/60
                            pointer-coarse:mt-0
                            pointer-coarse:text-sm
                        "
                    >
                        {subtitle}
                    </p>
                )}
            </div>
        </div>
    );
}