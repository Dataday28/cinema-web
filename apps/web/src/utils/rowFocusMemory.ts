/**
 * Última tarjeta enfocada de cada fila (modo TV, V10.2): al volver a una fila
 * con el mando, el foco cae donde se dejó. WeakMap: las filas desmontadas se
 * liberan solas.
 */
const lastCardByRow = new WeakMap<HTMLElement, HTMLElement>();

export function rememberRowFocus(card: HTMLElement) {
    const row = card.closest<HTMLElement>('[data-media-row="true"]');

    if (row) lastCardByRow.set(row, card);
}

export function getRememberedRowFocus(row: HTMLElement): HTMLElement | null {
    const card = lastCardByRow.get(row);

    return card && card.isConnected && row.contains(card) ? card : null;
}
