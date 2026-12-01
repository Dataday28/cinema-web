import { BaseItemKind, ItemFields, type BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getSessionApi } from '@jellyfin/sdk/lib/utils/api/session-api';

import { createApi } from './client';
import type { StoredSession } from './session';

/** Lo que necesita una tarjeta de la prueba de concepto. */
export interface PosterItem {
    /** Id del elemento a reproducir (película o episodio). */
    id: string;
    title: string;
    subtitle?: string;
    posterUrl?: string;
    /** 0–1 si está a medias. */
    progress?: number;
}

export async function login(
    serverUrl: string,
    username: string,
    password: string
): Promise<StoredSession> {
    const api = createApi(serverUrl);

    const { data } = await getAuthenticationApi(api).authenticateUserByName({
        authenticateUserByName: { Username: username, Pw: password },
    });

    if (!data.AccessToken || !data.User?.Id) {
        throw new Error('Jellyfin no devolvió una sesión válida');
    }

    return {
        serverUrl,
        accessToken: data.AccessToken,
        userId: data.User.Id,
        username: data.User.Name ?? username,
    };
}

/** Invalida el token en el servidor. Best-effort: la sesión local se borra igual. */
export async function logout(session: StoredSession): Promise<void> {
    await getSessionApi(createApi(session.serverUrl, session.accessToken)).reportSessionEnded();
}

export async function getContinueWatching(session: StoredSession): Promise<PosterItem[]> {
    const api = createApi(session.serverUrl, session.accessToken);

    const { data } = await getLibraryApi(api).getResumeItems({
        userId: session.userId,
        limit: 20,
        includeItemTypes: [BaseItemKind.Movie, BaseItemKind.Episode],
        enableImages: true,
        enableUserData: true,
    });

    return (data.Items ?? []).map((item) => toPosterItem(item, session.serverUrl));
}

export async function getMovies(session: StoredSession): Promise<PosterItem[]> {
    const api = createApi(session.serverUrl, session.accessToken);

    const { data } = await getLibraryApi(api).getItems({
        userId: session.userId,
        includeItemTypes: [BaseItemKind.Movie],
        recursive: true,
        enableImages: true,
        enableUserData: true,
        fields: [ItemFields.Overview],
        sortBy: ['DateCreated'],
        sortOrder: ['Descending'],
        limit: 30,
    });

    return (data.Items ?? []).map((item) => toPosterItem(item, session.serverUrl));
}

/** Póster vertical (Primary) a 480 px, como en la web; los episodios usan el de su serie. */
function toPosterItem(item: BaseItemDto, serverUrl: string): PosterItem {
    const isEpisode = item.Type === BaseItemKind.Episode;
    const imageItemId = isEpisode ? item.SeriesId : item.Id;
    const hasPoster = isEpisode ? !!item.SeriesPrimaryImageTag : !!item.ImageTags?.Primary;

    const position = item.UserData?.PlaybackPositionTicks ?? 0;
    const runtime = item.RunTimeTicks ?? 0;

    return {
        id: item.Id ?? '',
        title: isEpisode ? (item.SeriesName ?? item.Name ?? '') : (item.Name ?? ''),
        subtitle: isEpisode
            ? `T${item.ParentIndexNumber ?? '?'}:E${item.IndexNumber ?? '?'} · ${item.Name ?? ''}`
            : item.ProductionYear
              ? String(item.ProductionYear)
              : undefined,
        posterUrl:
            imageItemId && hasPoster
                ? `${serverUrl}/Items/${imageItemId}/Images/Primary?maxWidth=480&quality=90`
                : undefined,
        progress: position > 0 && runtime > 0 ? Math.min(1, position / runtime) : undefined,
    };
}
