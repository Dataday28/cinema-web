import { Pause, Play, RotateCcw, RotateCw } from 'lucide-react';

interface TouchPlaybackControlsProps {
    visible: boolean;
    isPlaying: boolean;
    /** Cargando: el indicador ocupa el centro, se oculta el botón grande. */
    isBuffering: boolean;
    onPlayPause: () => void;
    onSkip: (seconds: number) => void;
}

const buttonClass = `
    pointer-events-auto
    flex items-center justify-center
    rounded-full
    bg-black/45
    text-white
    backdrop-blur-sm
    cursor-pointer
    focus:outline-none
    focus-visible:ring-2
    focus-visible:ring-sky-400
`;

/**
 * Controles centrales para pantallas táctiles (V9.5): −10 s, reproducir/
 * pausar grande y +10 s. Solo se muestran con `pointer: coarse`; en
 * escritorio siguen los botones de la barra inferior.
 */
export function TouchPlaybackControls({
    visible,
    isPlaying,
    isBuffering,
    onPlayPause,
    onSkip,
}: TouchPlaybackControlsProps) {
    return (
        <div
            className={`
                pointer-events-none
                absolute inset-0 z-30
                hidden pointer-coarse:flex
                items-center justify-center
                gap-10 sm:gap-16
                transition-opacity duration-300
                ${visible ? 'opacity-100' : 'invisible opacity-0'}
            `}
        >
            <button
                type="button"
                onClick={() => onSkip(-10)}
                aria-label="Retroceder 10 segundos"
                className={`${buttonClass} h-14 w-14`}
            >
                <RotateCcw size={30} />
            </button>

            <button
                type="button"
                onClick={onPlayPause}
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                className={`${buttonClass} h-18 w-18 ${isBuffering ? 'invisible' : ''}`}
            >
                {isPlaying ? (
                    <Pause size={40} fill="currentColor" />
                ) : (
                    <Play size={40} fill="currentColor" className="ml-1" />
                )}
            </button>

            <button
                type="button"
                onClick={() => onSkip(10)}
                aria-label="Adelantar 10 segundos"
                className={`${buttonClass} h-14 w-14`}
            >
                <RotateCw size={30} />
            </button>
        </div>
    );
}
