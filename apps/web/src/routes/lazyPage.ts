import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'jellyfin-web-chunk-reload-at';
const RELOAD_GUARD_MS = 10_000;
const RETRY_DELAY_MS = 1_000;

function wait(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Recarga una sola vez cada 10 s (evita bucles si el fallo persiste). */
function reloadOnce(): boolean {
    try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);

        if (Date.now() - last < RELOAD_GUARD_MS) {
            return false;
        }

        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
        return false;
    }

    window.location.reload();
    return true;
}

/**
 * `React.lazy` para páginas, tolerante a fallos de descarga del chunk:
 * - reintenta una vez (corte de red momentáneo);
 * - si sigue fallando con conexión, recarga la página una vez: tras publicar
 *   una versión nueva los nombres de los chunks cambian y los antiguos dan 404;
 * - si no, lanza el error y lo muestra el ErrorBoundary de la ruta.
 *
 * React guarda en caché un `lazy` fallido ("Reintentar" no lo recuperaría),
 * por eso los reintentos se hacen aquí dentro.
 */
export function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
    return lazy(async () => {
        try {
            return { default: await load() };
        } catch {
            await wait(RETRY_DELAY_MS);

            try {
                return { default: await load() };
            } catch (error) {
                if (navigator.onLine && reloadOnce()) {
                    // La página se está recargando: no mostrar el error mientras tanto.
                    return new Promise<never>(() => {});
                }

                throw error;
            }
        }
    });
}
