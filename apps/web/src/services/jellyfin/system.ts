import { getSystemApi } from '@jellyfin/sdk/lib/utils/api/system-api';
import { createJellyfinApi } from './client';

/** El ping debe responder rápido; si tarda más, se considera sin conexión. */
const PING_TIMEOUT_MS = 6_000;

export interface ServerInfo {
    name?: string;
    version?: string;
}

/**
 * Comprueba que el servidor responde (endpoint público, sin token) y
 * devuelve su nombre y versión. Lanza el error del SDK si no hay respuesta.
 */
export async function pingServer(): Promise<ServerInfo> {
    const api = createJellyfinApi();

    const response = await getSystemApi(api).getPublicSystemInfo({
        timeout: PING_TIMEOUT_MS,
    });

    return {
        name: response.data.ServerName ?? undefined,
        version: response.data.Version ?? undefined,
    };
}
