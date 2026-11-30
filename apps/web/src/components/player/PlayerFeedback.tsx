import {
    Pause,
    Play,
    RotateCcw,
    RotateCw,
} from 'lucide-react';

export type PlayerFeedbackType =
    | 'play'
    | 'pause'
    | 'backward'
    | 'forward';

interface PlayerFeedbackProps {
    type: PlayerFeedbackType | null;
}

export function PlayerFeedback({
    type,
}: PlayerFeedbackProps) {
    if (!type) {
        return null;
    }

    const icon = {
        play: <Play size={42} fill="currentColor" />,
        pause: <Pause size={42} fill="currentColor" />,
        backward: <RotateCcw size={42} />,
        forward: <RotateCw size={42} />,
    }[type];

    const label = {
        play: undefined,
        pause: undefined,
        backward: '10 s',
        forward: '10 s',
    }[type];

    // En táctil (V9.5): los saltos aparecen en el lado tocado y play/pausa
    // no se superpone al botón central.
    const touchPosition = {
        play: 'pointer-coarse:hidden',
        pause: 'pointer-coarse:hidden',
        backward: 'pointer-coarse:justify-start pointer-coarse:pl-[8%]',
        forward: 'pointer-coarse:justify-end pointer-coarse:pr-[8%]',
    }[type];

    return (
        <div
            className={`
                pointer-events-none
                absolute
                inset-0
                z-30
                flex
                items-center
                justify-center
                ${touchPosition}
            `}
        >
            <div
                className="
                    flex
                    h-24
                    min-w-24
                    items-center
                    justify-center
                    gap-2
                    rounded-full
                    bg-black/55
                    px-6
                    text-white
                    backdrop-blur-sm
                    animate-[player-feedback_500ms_ease-out]
                "
            >
                {icon}

                {label && (
                    <span className="text-lg font-semibold">
                        {label}
                    </span>
                )}
            </div>
        </div>
    );
}