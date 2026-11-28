/** Zona de la pantalla tocada en el reproductor (tercios horizontales). */
export type TapZone = 'left' | 'center' | 'right';

export interface TapRecord {
    /** Marca de tiempo del evento (ms). */
    time: number;
    zone: TapZone;
}

/** Tiempo máximo entre dos toques para contarlos como doble toque. */
export const DOUBLE_TAP_MS = 300;

/** Tercio de la pantalla en el que cae `x` (relativo al elemento). */
export function getTapZone(x: number, width: number): TapZone {
    if (width <= 0) return 'center';

    const ratio = x / width;

    if (ratio < 1 / 3) return 'left';
    if (ratio > 2 / 3) return 'right';

    return 'center';
}

/**
 * Doble toque: mismo tercio y dentro del margen de tiempo. Los toques
 * seguidos en un lateral encadenan saltos (3 toques = 2 saltos).
 */
export function isDoubleTap(
    previous: TapRecord | null,
    current: TapRecord,
    maxDelay: number = DOUBLE_TAP_MS
): boolean {
    if (!previous) return false;

    const elapsed = current.time - previous.time;

    return elapsed >= 0 && elapsed < maxDelay && previous.zone === current.zone;
}
