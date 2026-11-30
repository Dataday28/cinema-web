/**
 * Navegación espacial con el mando (V10.2): lógica pura, sin DOM, para
 * poder probarla. El componente `TvSpatialNavigation` mide los elementos y
 * mueve el foco.
 */

export type SpatialDirection = 'up' | 'down' | 'left' | 'right';

/** Subconjunto de DOMRect: basta con los bordes. */
export interface SpatialRect {
    top: number;
    left: number;
    right: number;
    bottom: number;
}

export interface SpatialCandidate<T> {
    item: T;
    rect: SpatialRect;
}

const ARROW_DIRECTIONS: Partial<Record<string, SpatialDirection>> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
};

export function getArrowDirection(key: string): SpatialDirection | null {
    return ARROW_DIRECTIONS[key] ?? null;
}

export function isHorizontal(direction: SpatialDirection): boolean {
    return direction === 'left' || direction === 'right';
}

/** Peso de la desviación lateral frente a la distancia en la dirección. */
const ORTHOGONAL_WEIGHT = 2;
/** Desempate: preferir el más centrado entre los alineados. */
const CENTER_WEIGHT = 0.1;

/**
 * El candidato más cercano en la dirección indicada, o null si no hay.
 *
 * - Solo cuenta lo que está realmente en esa dirección: su borde cercano debe
 *   avanzar más de la mitad del tamaño menor (así un botón algo más alto de la
 *   misma fila, o una tarjeta ampliada por el foco, no cuentan como "abajo").
 * - Puntuación: distancia en la dirección + 2 × separación lateral (0 si se
 *   solapan en el otro eje) + un pequeño desempate por centrado.
 */
export function pickSpatialCandidate<T>(
    current: SpatialRect,
    candidates: readonly SpatialCandidate<T>[],
    direction: SpatialDirection
): T | null {
    let best: T | null = null;
    let bestScore = Infinity;

    for (const { item, rect } of candidates) {
        const score = getScore(current, rect, direction);

        if (score !== null && score < bestScore) {
            bestScore = score;
            best = item;
        }
    }

    return best;
}

function getScore(
    current: SpatialRect,
    rect: SpatialRect,
    direction: SpatialDirection
): number | null {
    const horizontal = isHorizontal(direction);

    const currentSize = horizontal
        ? current.right - current.left
        : current.bottom - current.top;
    const candidateSize = horizontal
        ? rect.right - rect.left
        : rect.bottom - rect.top;
    const minAdvance = Math.min(currentSize, candidateSize) / 2;

    // Avance del borde cercano y hueco entre ambos en la dirección.
    let advance: number;
    let gap: number;

    switch (direction) {
        case 'down':
            advance = rect.top - current.top;
            gap = rect.top - current.bottom;
            break;
        case 'up':
            advance = current.bottom - rect.bottom;
            gap = current.top - rect.bottom;
            break;
        case 'right':
            advance = rect.left - current.left;
            gap = rect.left - current.right;
            break;
        case 'left':
            advance = current.right - rect.right;
            gap = current.left - rect.right;
            break;
    }

    if (advance <= minAdvance) return null;

    const [currentStart, currentEnd, start, end] = horizontal
        ? [current.top, current.bottom, rect.top, rect.bottom]
        : [current.left, current.right, rect.left, rect.right];

    const orthogonalGap = Math.max(0, start - currentEnd, currentStart - end);
    const centerOffset = Math.abs((start + end) / 2 - (currentStart + currentEnd) / 2);

    return (
        Math.max(0, gap) +
        orthogonalGap * ORTHOGONAL_WEIGHT +
        centerOffset * CENTER_WEIGHT
    );
}

/** Qué hacer con las flechas según el control enfocado. */
export type ArrowOwner = 'spatial' | 'native';

export interface FocusedControl {
    tagName: string;
    type?: string;
    isContentEditable?: boolean;
}

const TEXT_INPUT_TYPES = new Set([
    'text', 'search', 'email', 'url', 'tel', 'password', 'number',
]);

/**
 * Si las flechas son del control (moverse por el texto, elegir otra opción)
 * o de la navegación espacial. En TV no se puede quedar atrapado en un campo:
 * arriba/abajo siempre salen de los de una línea.
 */
export function getArrowOwner(
    control: FocusedControl,
    direction: SpatialDirection
): ArrowOwner {
    const tag = control.tagName.toLowerCase();

    if (control.isContentEditable || tag === 'textarea') return 'native';

    if (tag === 'input') {
        const type = (control.type ?? 'text').toLowerCase();

        // Texto: izquierda/derecha mueven el cursor.
        if (TEXT_INPUT_TYPES.has(type)) {
            return isHorizontal(direction) ? 'native' : 'spatial';
        }

        // Opciones y deslizadores: izquierda/derecha cambian el valor.
        if (type === 'radio' || type === 'range') {
            return isHorizontal(direction) ? 'native' : 'spatial';
        }
    }

    // Los <select> se abren con OK; con flechas cambiarían de valor sin querer.
    return 'spatial';
}
