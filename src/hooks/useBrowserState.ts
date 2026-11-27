import { useSyncExternalStore } from 'react';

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

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(callback: () => void): () => void {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    query.addEventListener('change', callback);

    return () => query.removeEventListener('change', callback);
}

/** `true` si el sistema pide reducir el movimiento. */
export function usePrefersReducedMotion(): boolean {
    return useSyncExternalStore(
        subscribeToReducedMotion,
        () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
        () => false
    );
}
