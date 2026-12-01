import {
    Jellyfin,
    type Api,
} from '@jellyfin/sdk';
import { configureJellyfinClient } from '@jellyfin-cinema/core/jellyfin/client';
import { getActiveServerAddress } from './serverStore';
import { APP_VERSION } from '../../appInfo';

/**
 * Cliente del SDK. También se usa sin servidor activo para probar
 * direcciones (discovery) en la página de selección de servidor.
 */
export const jellyfin = new Jellyfin({
    clientInfo: {
        // El nombre se mantiene para no alterar cómo Jellyfin identifica las
        // sesiones ya existentes; solo cambia la versión.
        name: 'My Jellyfin Client',
        version: APP_VERSION,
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

// También para peticiones sin createJellyfinApi (discovery en /servidor).
jellyfin.createApi('http://localhost').axiosInstance.defaults.timeout =
    REQUEST_TIMEOUT_MS;

export function createJellyfinApi(
    accessToken?: string
): Api {
    const api = jellyfin.createApi(
        getJellyfinUrl(),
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
    const api = jellyfin.createApi(getJellyfinUrl() || 'http://localhost');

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

/**
 * Dirección del servidor activo (elegido en /servidor). Cadena vacía si no
 * hay ninguno: las rutas protegidas redirigen a /servidor antes de pedir datos.
 */
export function getJellyfinUrl(): string {
    return getActiveServerAddress() ?? '';
}

// Los servicios compartidos (`@jellyfin-cinema/core/jellyfin/*`) usan este
// cliente: mismo SDK, servidor activo, timeout e interceptores de la web.
// main.tsx importa este módulo antes que nada para que quede registrado.
configureJellyfinClient({
    createApi: createJellyfinApi,
    getServerUrl: getJellyfinUrl,
});

function getDeviceId(): string {
    const key = 'jellyfin-device-id';

    let id = localStorage.getItem(key);

    if (!id) {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            id = crypto.randomUUID();
        } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            // Fallback con getRandomValues (contextos no seguros, p. ej. http en la LAN,
            // donde randomUUID no existe). UUID v4: versión 4 y variante 10xx.
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
            bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

            const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
            id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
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