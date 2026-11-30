/**
 * Entrada de historial para el modal de detalles en pantallas táctiles (V9.4):
 * al abrirlo se añade una entrada con esta marca en `location.state`, así el
 * botón/gesto Atrás de Android cierra los detalles en vez de salir de la página.
 */
const DETAILS_HISTORY_KEY = 'mediaDetails';

function asRecord(state: unknown): Record<string, unknown> | null {
    return typeof state === 'object' && state !== null && !Array.isArray(state)
        ? (state as Record<string, unknown>)
        : null;
}

/** `true` si el estado de la ubicación es la entrada añadida por los detalles. */
export function hasDetailsHistoryEntry(state: unknown): boolean {
    return asRecord(state)?.[DETAILS_HISTORY_KEY] === true;
}

/** Estado para la nueva entrada: conserva el anterior (p. ej. `from` del login). */
export function withDetailsHistoryEntry(state: unknown): Record<string, unknown> {
    return { ...(asRecord(state) ?? {}), [DETAILS_HISTORY_KEY]: true };
}
