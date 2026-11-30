export type NavigationDirection = 'left' | 'right';
export type VerticalDirection = 'up' | 'down';

export function getAdjacentMediaCard(
    currentCard: HTMLElement,
    direction: NavigationDirection
): HTMLElement | null {
    const row = currentCard.closest<HTMLElement>(
        '[data-media-row="true"]'
    );

    if (!row) return null;

    const cards = Array.from(
        row.querySelectorAll<HTMLElement>(
            '[data-media-card="true"]'
        )
    ).filter((card) => {
        return (
            card.isConnected &&
            card.getClientRects().length > 0 &&
            !card.closest('[aria-hidden="true"]')
        );
    });

    const currentIndex = cards.indexOf(currentCard);

    if (currentIndex === -1) {
        return null;
    }

    const nextIndex =
        direction === 'right'
            ? currentIndex + 1
            : currentIndex - 1;

    return cards[nextIndex] ?? null;
}

export function getVisibleMediaCards(
    row: HTMLElement
): HTMLElement[] {
    return Array.from(
        row.querySelectorAll<HTMLElement>(
            '[data-media-card="true"]'
        )
    ).filter((card) => {
        return (
            card.isConnected &&
            card.getClientRects().length > 0 &&
            !card.closest('[aria-hidden="true"]')
        );
    });
}

/**
 * Dentro de una cuadrícula (MediaGrid, `data-media-grid`), la tarjeta de la
 * fila visual de arriba/abajo más cercana en horizontal. null si la tarjeta
 * ya está en la primera/última fila visual.
 */
function getVerticalCardInGrid(
    grid: HTMLElement,
    currentCard: HTMLElement,
    direction: VerticalDirection
): HTMLElement | null {
    const currentRect = currentCard.getBoundingClientRect();
    const currentCenterX = currentRect.left + currentRect.width / 2;
    // Margen para no confundir tarjetas de la misma fila (escala del foco).
    const tolerance = currentRect.height / 2;

    const candidates = getVisibleMediaCards(grid)
        .filter((card) => card !== currentCard)
        .map((card) => ({ card, rect: card.getBoundingClientRect() }))
        .filter(({ rect }) =>
            direction === 'down'
                ? rect.top > currentRect.top + tolerance
                : rect.top < currentRect.top - tolerance
        );

    if (candidates.length === 0) return null;

    // Primero la fila visual más cercana; dentro de ella, la más alineada.
    const rowTop = direction === 'down'
        ? Math.min(...candidates.map(({ rect }) => rect.top))
        : Math.max(...candidates.map(({ rect }) => rect.top));

    let nearest: HTMLElement | null = null;
    let nearestDistance = Infinity;

    for (const { card, rect } of candidates) {
        if (Math.abs(rect.top - rowTop) > tolerance) continue;

        const distance = Math.abs(rect.left + rect.width / 2 - currentCenterX);

        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearest = card;
        }
    }

    return nearest;
}

/**
 * @param getPreferredCard opcional (modo TV): tarjeta recordada de una fila;
 * si sigue en ella, se usa en vez de la más cercana en horizontal.
 */
export function getVerticalMediaCard(
    currentCard: HTMLElement,
    direction: VerticalDirection,
    getPreferredCard?: (row: HTMLElement) => HTMLElement | null
): HTMLElement | null {
    const currentRow = currentCard.closest<HTMLElement>(
        '[data-media-row="true"]'
    );

    if (!currentRow) return null;

    if (currentRow.dataset.mediaGrid === 'true') {
        const inGrid = getVerticalCardInGrid(
            currentRow,
            currentCard,
            direction
        );

        // En el borde de la cuadrícula se sigue con otras filas (si las hay).
        if (inGrid) return inGrid;
    }

    const rows = Array.from(
        document.querySelectorAll<HTMLElement>(
            '[data-media-row="true"]'
        )
    ).filter((row) => {
        return (
            row.isConnected &&
            row.getClientRects().length > 0 &&
            !row.closest('[aria-hidden="true"]')
        );
    });

    const currentRowIndex = rows.indexOf(currentRow);

    if (currentRowIndex === -1) return null;

    const step = direction === 'down' ? 1 : -1;

    const currentRect = currentCard.getBoundingClientRect();
    const currentCenterX =
        currentRect.left + currentRect.width / 2;

    for (
        let index = currentRowIndex + step;
        index >= 0 && index < rows.length;
        index += step
    ) {
        const row = rows[index];

        if (!row) continue;

        const cards = getVisibleMediaCards(row);

        if (cards.length === 0) continue;

        const preferred = getPreferredCard?.(row);

        if (preferred && cards.includes(preferred)) {
            return preferred;
        }

        let nearestCard: HTMLElement | null = null;
        let nearestDistance = Infinity;

        for (const card of cards) {
            const rect = card.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;

            const distance = Math.abs(
                centerX - currentCenterX
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestCard = card;
            }
        }

        return nearestCard;
    }

    return null;
}