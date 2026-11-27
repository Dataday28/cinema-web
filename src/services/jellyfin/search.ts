import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import {
    BaseItemKind,
    ItemFields,
} from '@jellyfin/sdk/lib/generated-client/models';
import type { MediaItem } from '../../types/media';
import { createJellyfinApi } from './client';
import { mapMediaItem } from './mappers';

interface SearchRequest {
    accessToken: string;
    userId: string;
}

export interface SearchGroup {
    items: MediaItem[];
    totalCount: number;
}

export interface SearchResults {
    movies: SearchGroup;
    series: SearchGroup;
    episodes: SearchGroup;
}

/** Resultados por grupo (los totales indican si hay más). */
const GROUP_LIMIT = 24;

async function searchByType(
    searchTerm: string,
    type: BaseItemKind,
    { accessToken, userId }: SearchRequest,
    signal: AbortSignal
): Promise<SearchGroup> {
    const api = createJellyfinApi(accessToken);

    const response = await getLibraryApi(api).getItems(
        {
            userId,
            searchTerm,
            recursive: true,
            includeItemTypes: [type],
            limit: GROUP_LIMIT,
            enableTotalRecordCount: true,
            enableImages: true,
            enableUserData: true,
            fields: [
                ItemFields.Overview,
                ItemFields.Genres,
            ],
        },
        // Cancela la petición si el usuario sigue escribiendo.
        { signal }
    );

    return {
        items: (response.data.Items ?? [])
            .filter((item) => item.Id)
            .map(mapMediaItem),
        totalCount: response.data.TotalRecordCount ?? 0,
    };
}

/**
 * Busca películas, series y episodios en paralelo. Jellyfin ordena por
 * relevancia cuando hay `searchTerm`. Se pide por tipo para que los
 * episodios (muy numerosos) no desplacen a películas y series.
 */
export async function searchLibrary(
    searchTerm: string,
    auth: SearchRequest,
    signal: AbortSignal
): Promise<SearchResults> {
    const [movies, series, episodes] = await Promise.all([
        searchByType(searchTerm, BaseItemKind.Movie, auth, signal),
        searchByType(searchTerm, BaseItemKind.Series, auth, signal),
        searchByType(searchTerm, BaseItemKind.Episode, auth, signal),
    ]);

    return { movies, series, episodes };
}
