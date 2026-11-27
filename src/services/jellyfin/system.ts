import { getSystemApi } from '@jellyfin/sdk/lib/utils/api/system-api';
import { createJellyfinApi } from './client';

/** El ping debe responder rápido; si tarda más, se considera sin conexión. */
const PING_TIMEOUT_MS = 6_000;

/**
 * Comprueba que el servidor responde (endpoint público, sin token).
 * Lanza el error del SDK si no hay respuesta.
 */
export async function pingServer(): Promise<void> {
    const api = createJellyfinApi();

    await getSystemApi(api).getPublicSystemInfo({
        timeout: PING_TIMEOUT_MS,
    });
}
