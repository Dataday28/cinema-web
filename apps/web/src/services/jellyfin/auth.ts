import {
    getAuthenticationApi,
} from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { getSessionApi } from '@jellyfin/sdk/lib/utils/api/session-api';
import { getUserApi } from '@jellyfin/sdk/lib/utils/api/user-api';
import { createJellyfinApi } from './client';

export interface JellyfinSession {
    accessToken: string;
    userId: string;
    username: string;
}

export async function login(
    username: string,
    password: string
): Promise<JellyfinSession> {

    const api = createJellyfinApi();

    const authApi =
        getAuthenticationApi(api);

    const response =
        await authApi.authenticateUserByName({
            authenticateUserByName: {
                Username: username,
                Pw: password,
            },
        });

    const result = response.data;

    if (
        !result.AccessToken ||
        !result.User?.Id
    ) {
        throw new Error(
            'Jellyfin no devolvió una sesión válida'
        );
    }

    return {
        accessToken: result.AccessToken,
        userId: result.User.Id,
        username:
            result.User.Name ?? username,
    };
}

/**
 * Comprueba que el token guardado sigue siendo válido. Lanza el error del
 * SDK (401 si caducó/se revocó; de red si el servidor no responde).
 */
export async function validateSession(
    accessToken: string
): Promise<void> {
    const api = createJellyfinApi(accessToken);

    await getUserApi(api).getCurrentUser();
}

/**
 * Avisa al servidor de que la sesión terminó (invalida el token).
 * Best-effort: si falla (servidor caído), la sesión local se borra igual.
 */
export async function endServerSession(
    accessToken: string
): Promise<void> {
    const api = createJellyfinApi(accessToken);

    await getSessionApi(api).reportSessionEnded();
}