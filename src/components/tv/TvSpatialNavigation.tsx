import { useEffect, useEffectEvent } from 'react';
import { useLocation } from 'react-router-dom';

import { useTvMode } from '../../hooks/useTvMode';
import { getVisibleMediaCards } from '../../utils/mediaNavegation';
import { rememberRowFocus } from '../../utils/rowFocusMemory';
import {
    FIXED_LAYER_SELECTOR,
    MEDIA_CARD_SELECTOR,
    MEDIA_ROW_SELECTOR,
    findSpatialTarget,
    getFocusables,
    getScope,
    getVisibleRows,
    isInFixedLayer,
} from '../../utils/spatialFocus';
import {
    getArrowDirection,
    getArrowOwner,
    type SpatialDirection,
} from '../../utils/spatialNavigation';

/** Dónde estaba el foco en cada entrada del historial (para volver). */
type SavedFocus =
    | { kind: 'card'; row: number; card: number }
    | { kind: 'index'; index: number };

const MAX_SAVED_PAGES = 50;
const savedFocusByEntry = new Map<string, SavedFocus>();

function describeFocus(element: HTMLElement): SavedFocus | null {
    // Dentro de un diálogo no se guarda: al volver a la página estará cerrado.
    if (element.closest('[aria-modal="true"]')) return null;

    if (element.matches(MEDIA_CARD_SELECTOR)) {
        const rowElement = element.closest<HTMLElement>(MEDIA_ROW_SELECTOR);
        const row = rowElement ? getVisibleRows().indexOf(rowElement) : -1;
        const card = rowElement ? getVisibleMediaCards(rowElement).indexOf(element) : -1;

        if (row >= 0 && card >= 0) return { kind: 'card', row, card };
    }

    const index = getFocusables(document.body).indexOf(element);

    return index >= 0 ? { kind: 'index', index } : null;
}

function findSavedTarget(saved: SavedFocus): HTMLElement | null {
    if (saved.kind === 'card') {
        const row = getVisibleRows()[saved.row];
        const cards = row ? getVisibleMediaCards(row) : [];

        return cards[saved.card] ?? cards[cards.length - 1] ?? null;
    }

    return getFocusables(document.body)[saved.index] ?? null;
}

function isInViewport(element: HTMLElement): boolean {
    const rect = element.getBoundingClientRect();

    return rect.bottom > 0 && rect.top < window.innerHeight;
}

/** Sin foco (al cargar o al volver a una página): dónde empezar. */
function getStartTarget(scope: HTMLElement, saved: SavedFocus | undefined): HTMLElement | null {
    if (scope === document.body && saved) {
        const target = findSavedTarget(saved);

        if (target) return target;
    }

    // Primero el contenido de la página (Hero, filas) antes que el Navbar.
    const content = scope.querySelector<HTMLElement>('main') ?? scope;
    const inContent = getFocusables(content);

    return (
        inContent.find(isInViewport) ??
        inContent[0] ??
        getFocusables(scope)[0] ??
        null
    );
}

function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Mantiene visible el elemento enfocado (el Navbar fijo tapa la parte de arriba). */
function revealElement(element: HTMLElement, direction: SpatialDirection | null) {
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

    if (isInFixedLayer(element)) {
        // Al subir al Navbar se vuelve al principio de la página.
        if (direction === 'up') window.scrollTo({ top: 0, behavior });
        return;
    }

    const rect = element.getBoundingClientRect();
    const header = document.querySelector<HTMLElement>(FIXED_LAYER_SELECTOR);
    const inPage = !element.closest('[aria-modal="true"]');
    const topInset = inPage && header ? header.getBoundingClientRect().bottom : 0;

    // Lo que está en la primera pantalla (Hero): mostrar la página desde arriba.
    if (inPage && rect.top + window.scrollY < window.innerHeight / 2) {
        if (rect.top < topInset) window.scrollTo({ top: 0, behavior });
        return;
    }

    const hidden =
        rect.top < topInset ||
        rect.bottom > window.innerHeight ||
        rect.left < 0 ||
        rect.right > window.innerWidth;

    if (hidden) {
        element.scrollIntoView({ block: 'center', inline: 'nearest', behavior });
    }
}

function focusElement(element: HTMLElement, direction: SpatialDirection | null) {
    element.focus({ preventScroll: true });
    revealElement(element, direction);
}

/**
 * Navegación espacial con las flechas del mando en toda la página (V10.2,
 * solo modo TV y fuera del reproductor).
 *
 * Las tarjetas siguen moviéndose ellas mismas dentro de filas y cuadrículas
 * (MediaCard + mediaNavegation); lo que no resuelven (salir de una fila hacia
 * el Hero, el Navbar o los filtros) llega aquí sin `preventDefault`.
 */
export function TvSpatialNavigation() {
    const { isTvMode } = useTvMode();
    const location = useLocation();
    const active = isTvMode && !location.pathname.startsWith('/watch');

    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

        const direction = getArrowDirection(event.key);

        if (!direction) return;

        const scope = getScope();
        const focused = document.activeElement;
        const current =
            focused instanceof HTMLElement && focused !== document.body && scope.contains(focused)
                ? focused
                : null;

        if (!current) {
            const start = getStartTarget(scope, savedFocusByEntry.get(location.key));

            if (start) {
                event.preventDefault();
                focusElement(start, null);
            }
            return;
        }

        const owner = getArrowOwner(
            {
                tagName: current.tagName,
                type: current instanceof HTMLInputElement ? current.type : undefined,
                isContentEditable: current.isContentEditable,
            },
            direction
        );

        if (owner === 'native') return;

        const target = findSpatialTarget(current, direction, scope);

        // Sin destino se deja el comportamiento normal (desplazar la página).
        if (!target) return;

        event.preventDefault();
        focusElement(target, direction);
    });

    const onFocusIn = useEffectEvent((event: FocusEvent) => {
        const target = event.target;

        if (!(target instanceof HTMLElement)) return;

        if (target.matches(MEDIA_CARD_SELECTOR)) rememberRowFocus(target);

        const saved = describeFocus(target);

        if (!saved) return;

        savedFocusByEntry.delete(location.key);
        savedFocusByEntry.set(location.key, saved);

        if (savedFocusByEntry.size > MAX_SAVED_PAGES) {
            const oldest = savedFocusByEntry.keys().next().value;

            if (oldest !== undefined) savedFocusByEntry.delete(oldest);
        }
    });

    useEffect(() => {
        if (!active) return;

        // Burbuja (no captura): las tarjetas y los menús deciden primero.
        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('focusin', onFocusIn);

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('focusin', onFocusIn);
        };
    }, [active]);

    return null;
}
