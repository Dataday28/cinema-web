import { getRememberedRowFocus } from './rowFocusMemory';
import {
    isHorizontal,
    pickSpatialCandidate,
    type SpatialDirection,
} from './spatialNavigation';

/**
 * Parte de DOM de la navegación espacial (V10.2): qué elementos pueden recibir
 * el foco y a cuál moverse. La usan `TvSpatialNavigation` (páginas) y el
 * reproductor (V10.4).
 */

export const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]',
].join(',');

/** Capa fija (Navbar): solo se elige si no hay nada en el contenido. */
export const FIXED_LAYER_SELECTOR = '[data-spatial-layer="fixed"]';
export const MEDIA_ROW_SELECTOR = '[data-media-row="true"]';
export const MEDIA_CARD_SELECTOR = '[data-media-card="true"]';

function isUsable(element: HTMLElement): boolean {
    return (
        element.tabIndex >= 0 &&
        element.getClientRects().length > 0 &&
        !element.closest('[aria-hidden="true"], [inert]') &&
        getComputedStyle(element).visibility !== 'hidden'
    );
}

export function getFocusables(scope: HTMLElement): HTMLElement[] {
    return Array.from(
        scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    ).filter(isUsable);
}

/** Con un diálogo modal abierto, solo se navega dentro de él. */
export function getScope(): HTMLElement {
    const modals = document.querySelectorAll<HTMLElement>('[aria-modal="true"]');

    return modals[modals.length - 1] ?? document.body;
}

export function isInFixedLayer(element: HTMLElement): boolean {
    return element.closest(FIXED_LAYER_SELECTOR) !== null;
}

export function getVisibleRows(): HTMLElement[] {
    return Array.from(
        document.querySelectorAll<HTMLElement>(MEDIA_ROW_SELECTOR)
    ).filter((row) => row.getClientRects().length > 0 && !row.closest('[aria-hidden="true"]'));
}

/**
 * Elemento al que mover el foco con una flecha, dentro de `scope`.
 * @param accept filtro opcional (p. ej. el reproductor descarta los controles ocultos).
 */
export function findSpatialTarget(
    current: HTMLElement,
    direction: SpatialDirection,
    scope: HTMLElement,
    accept?: (element: HTMLElement) => boolean
): HTMLElement | null {
    const candidates = getFocusables(scope)
        .filter((element) => element !== current && !element.contains(current))
        .filter((element) => !accept || accept(element))
        .map((element) => ({
            item: element,
            rect: element.getBoundingClientRect(),
            fixed: isInFixedLayer(element),
        }));

    // Desde el Navbar, izquierda/derecha siguen en el Navbar; en el resto de
    // casos primero el contenido (el Navbar flota encima de lo desplazado).
    const fixedFirst = isInFixedLayer(current) && isHorizontal(direction);
    const layers = fixedFirst ? [true, false] : [false, true];
    const currentRect = current.getBoundingClientRect();

    for (const fixed of layers) {
        const target = pickSpatialCandidate(
            currentRect,
            candidates.filter((candidate) => candidate.fixed === fixed),
            direction
        );

        if (!target) continue;

        // Al entrar en una fila, volver a la tarjeta en la que se dejó.
        const row = target.closest<HTMLElement>(MEDIA_ROW_SELECTOR);

        if (row && !row.contains(current)) {
            return getRememberedRowFocus(row) ?? target;
        }

        return target;
    }

    return null;
}
