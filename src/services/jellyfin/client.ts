import {
    Jellyfin,
    type Api,
} from '@jellyfin/sdk';

const JELLYFIN_URL =
    import.meta.env.VITE_JELLYFIN_URL;

if (!JELLYFIN_URL) {
    throw new Error(
        'VITE_JELLYFIN_URL no está configurada'
    );
}

const jellyfin = new Jellyfin({
    clientInfo: {
        name: 'My Jellyfin Client',
        version: '0.1.0',
    },

    deviceInfo: {
        name: 'Web Browser',
        id: getDeviceId(),
    },
});

/**
 * Límite de espera de las peticiones del SDK. Sin él, con el servidor
 * colgado la app se quedaba "cargando" indefinidamente. Las respuestas
 * normales tardan muy por debajo de esto.
 */
export const REQUEST_TIMEOUT_MS = 20_000;

export function createJellyfinApi(
    accessToken?: string
): Api {
    const api = jellyfin.createApi(
        JELLYFIN_URL,
        accessToken
    );

    // El SDK usa la instancia global de axios (solo la usa el SDK): fijarlo
    // aquí es idempotente y cubre todas las peticiones.
    api.axiosInstance.defaults.timeout = REQUEST_TIMEOUT_MS;

    return api;
}

/* ---------- Interceptor global: sesión caducada (401) y fallos de red ---------- */

/**
 * Recibe la cabecera Authorization de la petición rechazada (para ignorar
 * respuestas tardías de un token anterior). No se registra en ningún sitio.
 */
type UnauthorizedHandler = (authorizationHeader?: string) => void;

/** Una petición del SDK no obtuvo respuesta (servidor caído, sin red, timeout). */
type NetworkErrorHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let networkErrorHandler: NetworkErrorHandler | null = null;
let interceptorInstalled = false;

/** El login responde 401 con credenciales incorrectas: no es "sesión caducada". */
const AUTH_ENDPOINT = '/Users/AuthenticateByName';

function installInterceptor() {
    if (interceptorInstalled) return;

    interceptorInstalled = true;

    // Instancia global de axios: la que usan todas las Api del SDK.
    const api = jellyfin.createApi(JELLYFIN_URL);

    api.axiosInstance.interceptors.response.use(
        (response) => response,
        (error: unknown) => {
            const { response, config, code } = (error ?? {}) as {
                code?: string;
                response?: { status?: number };
                config?: {
                    url?: string;
                    headers?: { get?: (name: string) => unknown };
                };
            };

            if (
                response?.status === 401 &&
                !config?.url?.includes(AUTH_ENDPOINT)
            ) {
                const header = config?.headers?.get?.('Authorization');

                unauthorizedHandler?.(
                    typeof header === 'string' ? header : undefined
                );
            }

            // Sin respuesta y no cancelada a propósito: posible pérdida de conexión.
            if (!response && code !== 'ERR_CANCELED') {
                networkErrorHandler?.();
            }

            return Promise.reject(error);
        }
    );
}

/**
 * Registra qué hacer cuando el servidor rechaza el token (401) en cualquier
 * petición del SDK. Lo usa AuthProvider para cerrar la sesión. Devuelve la
 * función para quitarlo.
 */
export function setUnauthorizedHandler(
    handler: UnauthorizedHandler
): () => void {
    unauthorizedHandler = handler;
    installInterceptor();

    return () => {
        if (unauthorizedHandler === handler) {
            unauthorizedHandler = null;
        }
    };
}

/**
 * Registra qué hacer cuando una petición del SDK no obtiene respuesta. Lo usa
 * ConnectionProvider para comprobar la conexión al momento.
 */
export function setNetworkErrorHandler(
    handler: NetworkErrorHandler
): () => void {
    networkErrorHandler = handler;
    installInterceptor();

    return () => {
        if (networkErrorHandler === handler) {
            networkErrorHandler = null;
        }
    };
}

export function getJellyfinUrl() {
    return JELLYFIN_URL;
}

function getDeviceId(): string {
    const key = 'jellyfin-device-id';

    let id = localStorage.getItem(key);

    if (!id) {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            id = crypto.randomUUID();
        } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            // Fallback usando getRandomValues (suele estar disponible en más entornos)
            id = (([1e7] as any) + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c: number) =>
                (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
            );
        } else {
            // Fallback alternativo basado en Math.random
            id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
                const r = (Math.random() * 16) | 0;
                const v = c === 'x' ? r : (r & 0x3) | 0x8;
                return v.toString(16);
            });
        }

        localStorage.setItem(key, id ?? '');
    }

    return id ?? '';
}