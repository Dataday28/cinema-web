import { useCallback, useSyncExternalStore } from 'react';

function subscribeToVisibility(callback: () => void): () => void {
    document.addEventListener('visibilitychange', callback);

    return () => document.removeEventListener('visibilitychange', callback);
}

/** `true` mientras la pestaña está visible. */
export function usePageVisible(): boolean {
    return useSyncExternalStore(
        subscribeToVisibility,
        () => document.visibilityState === 'visible',
        () => true
    );
}

function useMediaQuery(query: string, serverValue: boolean): boolean {
    // Suscripción estable por consulta (si no, se volvería a suscribir en cada render).
    const subscribe = useCallback((callback: () => void) => {
        const list = window.matchMedia(query);
        list.addEventListener('change', callback);

        return () => list.removeEventListener('change', callback);
    }, [query]);

    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(query).matches,
        () => serverValue
    );
}

/**
 * `true` si el puntero principal puede pasar por encima (ratón, trackpad).
 * `false` en pantallas táctiles: allí no hay vistas previas por hover (V9.3).
 * Se decide por capacidad, no por ancho: una tablet con ratón sí tiene hover.
 */
export function useCanHover(): boolean {
    return useMediaQuery('(hover: hover)', true);
}

/**
 * `true` si el usuario activó el ahorro de datos (Chrome/Brave en Android:
 * `navigator.connection.saveData`). Sin la API, `false`. No es reactivo: se
 * consulta al decidir si empezar un tráiler.
 */
export function prefersDataSaving(): boolean {
    const connection = (
        navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;

    return connection?.saveData === true;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** `true` si el sistema pide reducir el movimiento. */
export function usePrefersReducedMotion(): boolean {
    return useMediaQuery(REDUCED_MOTION_QUERY, false);
}
