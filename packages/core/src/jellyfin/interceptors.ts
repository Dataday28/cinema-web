import type { Api } from '@jellyfin/sdk';

/**
 * Detección de sesión caducada (401) y de pérdida de conexión en cualquier
 * petición del SDK (V6.2/V6.3 en la web, V12.2 en la app). El SDK usa la
 * instancia **global** de axios, así que basta un interceptor para todas las
 * peticiones. Nunca se registran cabeceras ni tokens.
 */
export interface JellyfinErrorHandlers {
    /**
     * El servidor rechazó el token. Recibe la cabecera Authorization de la
     * petición rechazada para ignorar respuestas tardías de un token anterior.
     */
    onUnauthorized?: (authorizationHeader?: string) => void;
    /** Una petición no obtuvo respuesta (servidor caído, sin red, timeout). */
    onNetworkError?: () => void;
}

/** El login responde 401 con credenciales incorrectas: no es "sesión caducada". */
const AUTH_ENDPOINT = '/Users/AuthenticateByName';

const installed = new WeakSet<object>();

/**
 * Instala el interceptor una sola vez por instancia de axios. `getHandlers`
 * se consulta en cada error: los manejadores pueden cambiar sin reinstalar.
 */
export function installJellyfinErrorInterceptor(api: Api, getHandlers: () => JellyfinErrorHandlers): void {
    const instance = api.axiosInstance;

    if (installed.has(instance)) return;

    installed.add(instance);

    instance.interceptors.response.use(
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
            const handlers = getHandlers();

            if (response?.status === 401 && !config?.url?.includes(AUTH_ENDPOINT)) {
                const header = config?.headers?.get?.('Authorization');

                handlers.onUnauthorized?.(typeof header === 'string' ? header : undefined);
            }

            // Sin respuesta y no cancelada a propósito: posible pérdida de conexión.
            if (!response && code !== 'ERR_CANCELED') {
                handlers.onNetworkError?.();
            }

            return Promise.reject(error);
        }
    );
}
