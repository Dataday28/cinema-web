import type { MediaSegment } from '../types/playback';

/** Segundos finales en los que aparece la tarjeta "Siguiente episodio". */
export const NEXT_EPISODE_CARD_SECONDS = 20;

/**
 * Con segmento de créditos (Outro): segundos de créditos que se muestran
 * antes de pasar solo al siguiente episodio.
 */
export const OUTRO_AUTO_ADVANCE_SECONDS = 30;

/**
 * Intro o resumen en el que está la reproducción ("Saltar intro"). Se oculta
 * en el último segundo para no saltar "a nada". Los créditos no se saltan:
 * ahí aparece "Siguiente episodio".
 */
export function getActiveSkipSegment(segments: MediaSegment[], currentTime: number): MediaSegment | undefined {
    return segments.find(
        (segment) => segment.kind !== 'Outro' && currentTime >= segment.start && currentTime < segment.end - 1
    );
}

/** Adónde saltar: al final del segmento, sin pasar del final del vídeo (lo daría por terminado). */
export function getSkipTarget(segment: MediaSegment, duration: number): number {
    return duration > 0 ? Math.min(segment.end, duration - 1) : segment.end;
}

export interface NextEpisodeTiming {
    /** Desde aquí se muestra la tarjeta "Siguiente episodio". */
    cardStart: number;
    /** Aquí se pasa solo al siguiente (= duración si se espera al final). */
    autoAdvanceAt: number;
}

/**
 * Con créditos marcados (un Outro en la segunda mitad), la tarjeta sale al
 * empezar los créditos y se pasa al siguiente a los 30 s (o al final, si es
 * antes). Sin créditos: últimos 20 s y se pasa al terminar el vídeo.
 */
export function getNextEpisodeTiming(segments: MediaSegment[], duration: number): NextEpisodeTiming {
    const outroStart = segments.find(
        (segment) =>
            segment.kind === 'Outro' && duration > 0 && segment.start > duration / 2 && segment.start < duration
    )?.start;

    if (outroStart === undefined) {
        return { cardStart: duration - NEXT_EPISODE_CARD_SECONDS, autoAdvanceAt: duration };
    }

    return {
        cardStart: Math.min(outroStart, duration - NEXT_EPISODE_CARD_SECONDS),
        autoAdvanceAt: Math.min(outroStart + OUTRO_AUTO_ADVANCE_SECONDS, duration),
    };
}
