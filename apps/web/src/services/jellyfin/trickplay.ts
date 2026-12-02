import {
    getTrickPlayApi
} from '@jellyfin/sdk/lib/utils/api/trick-play-api';

import {
    createJellyfinApi
} from './client';

// Posición de la miniatura: lógica compartida en `core` (V12.6h).
export {
    getTrickplayPosition,
    type TrickplayPosition,
} from '@jellyfin-cinema/core/jellyfin/trickplay';

export async function getTrickplayTile(
    itemId: string,
    accessToken: string,
    mediaSourceId: string,
    width: number,
    index: number,
): Promise<Blob> {
    const api =
        createJellyfinApi(
            accessToken
        );

    const trickplayApi =
        getTrickPlayApi(api);

    const response =
        await trickplayApi
            .getTrickplayTileImage(
                {
                    itemId,
                    mediaSourceId,
                    width,
                    index,
                },
                {
                    responseType: 'blob',
                }
            );

    if (!(response.data instanceof Blob)) {
        throw new Error(
            'Jellyfin no devolvió el tile de Trickplay como Blob'
        );
    }

    return response.data;
}