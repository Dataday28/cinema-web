import { getUserDataApi } from '@jellyfin/sdk/lib/utils/api/user-data-api';
import { createJellyfinApi } from './client';

interface UserDataRequest {
    accessToken: string;
    userId: string;
}

/**
 * Marca o desmarca un elemento como favorito ("Mi lista").
 * Devuelve el estado que confirma el servidor.
 */
export async function setFavorite(
    itemId: string,
    isFavorite: boolean,
    { accessToken, userId }: UserDataRequest
): Promise<boolean> {
    const api = createJellyfinApi(accessToken);
    const userDataApi = getUserDataApi(api);

    const response = isFavorite
        ? await userDataApi.markFavoriteItem({ itemId, userId })
        : await userDataApi.unmarkFavoriteItem({ itemId, userId });

    return response.data.IsFavorite ?? isFavorite;
}
