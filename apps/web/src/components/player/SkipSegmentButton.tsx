import { ChevronsRight } from 'lucide-react';
import type { MediaSegmentKind } from '@jellyfin-cinema/core/types/playback';

/** Los créditos (Outro) no se saltan: ahí aparece "Siguiente episodio". */
export type SkippableSegmentKind =
    Exclude<MediaSegmentKind, 'Outro'>;

const LABELS: Record<SkippableSegmentKind, string> = {
    Intro: 'Saltar intro',
    Recap: 'Saltar resumen',
};

interface SkipSegmentButtonProps {
    kind: SkippableSegmentKind;
    onSkip: () => void;
}

/**
 * Visible mientras la reproducción está dentro de un segmento saltable,
 * aunque los controles estén ocultos. Atajo de teclado: S.
 */
export function SkipSegmentButton({
    kind,
    onSkip,
}: SkipSegmentButtonProps) {

    const label = LABELS[kind];

    return (
        <button
            type="button"
            // Visible aunque los controles estén ocultos (modo TV, V10.4).
            data-player-panel
            onClick={onSkip}
            aria-label={`${label} (S)`}
            title={`${label} (S)`}
            className="
                absolute
                bottom-32 right-4
                sm:bottom-36 sm:right-8
                z-40
                flex items-center gap-2
                cursor-pointer
                rounded
                border border-white/40
                bg-black/70
                px-5 py-2.5
                font-semibold text-white
                shadow-2xl
                backdrop-blur-sm
                transition
                hover:bg-white hover:text-black
                focus:outline-none
                focus-visible:ring-2
                focus-visible:ring-sky-400
            "
        >
            {label}
            <ChevronsRight size={20} />
        </button>
    );
}
