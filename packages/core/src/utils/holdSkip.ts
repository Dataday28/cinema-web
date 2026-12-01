/** Mantener pulsada izquierda/derecha en el reproductor (web V10.4, app V12.5): un salto cada 200 ms. */
export const HOLD_SKIP_INTERVAL_MS = 200;

/**
 * Segundos de cada salto al mantener pulsado: 10 s al principio y 10 s más
 * por cada segundo pulsado (5 saltos), hasta 60 s.
 */
export function getHoldSkipSeconds(repeatCount: number): number {
    const steps = Math.floor(Math.max(0, repeatCount) / 5);

    return Math.min(60, 10 * (1 + steps));
}
