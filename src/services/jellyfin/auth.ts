import {
    getAuthenticationApi,
} from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { getSessionApi } from '@jellyfin/sdk/lib/utils/api/session-api';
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
 * Avisa al servidor de que la sesión terminó (invalida el token).
 * Best-effort: si falla (servidor caído), la sesión local se borra igual.
 */
export async function endServerSession(
    accessToken: string
): Promise<void> {
    const api = createJellyfinApi(accessToken);

    await getSessionApi(api).reportSessionEnded();
}