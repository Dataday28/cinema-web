import type { TrickplayInfoDto } from '@jellyfin/sdk/lib/generated-client/models';

import type { TrickplayInfo } from '../types/playback';

/**
 * Trickplay (miniaturas de la escena al mover la barra de progreso), compartido
 * por la web y la app (V12.6h). Jellyfin guarda las miniaturas en "tiles": una
 * imagen con una rejilla de `tileWidth` × `tileHeight` miniaturas, una cada
 * `interval` milisegundos.
 */

/** Anchura preferida de las miniaturas (la que usa la web). */
const PREFERRED_WIDTH = '320';

export interface TrickplayPosition {
    thumbnailIndex: number;
    tileIndex: number;

    row: number;
    column: number;
}

/** Miniatura, tile y casilla dentro del tile para un segundo del vídeo. */
export function getTrickplayPosition(timeSeconds: number, trickplay: TrickplayInfo): TrickplayPosition {
    const rawThumbnailIndex = Math.floor((timeSeconds * 1000) / trickplay.interval);
    const thumbnailIndex = Math.min(Math.max(rawThumbnailIndex, 0), trickplay.thumbnailCount - 1);
    const imagesPerTile = trickplay.tileWidth * trickplay.tileHeight;
    const indexInTile = thumbnailIndex % imagesPerTile;

    return {
        thumbnailIndex,
        tileIndex: Math.floor(thumbnailIndex / imagesPerTile),
        row: Math.floor(indexInTile / trickplay.tileWidth),
        column: indexInTile % trickplay.tileWidth,
    };
}

/**
 * Datos de trickplay de una versión del archivo (`BaseItemDto.Trickplay`:
 * por id de fuente y por anchura). Prefiere 320 px; si faltan datos, nada.
 */
export function pickTrickplayInfo(
    trickplay: Record<string, Record<string, TrickplayInfoDto> | null> | null | undefined,
    mediaSourceId: string
): TrickplayInfo | undefined {
    const bySize = trickplay?.[mediaSourceId];

    if (!bySize) return undefined;

    const entry = bySize[PREFERRED_WIDTH] ?? Object.values(bySize)[0];

    if (
        !entry ||
        typeof entry.Width !== 'number' ||
        typeof entry.Height !== 'number' ||
        typeof entry.TileWidth !== 'number' ||
        typeof entry.TileHeight !== 'number' ||
        typeof entry.ThumbnailCount !== 'number' ||
        typeof entry.Interval !== 'number' ||
        entry.ThumbnailCount <= 0 ||
        entry.Interval <= 0 ||
        entry.TileWidth <= 0 ||
        entry.TileHeight <= 0
    ) {
        return undefined;
    }

    return {
        width: entry.Width,
        height: entry.Height,
        tileWidth: entry.TileWidth,
        tileHeight: entry.TileHeight,
        thumbnailCount: entry.ThumbnailCount,
        interval: entry.Interval,
        bandwidth: typeof entry.Bandwidth === 'number' ? entry.Bandwidth : undefined,
    };
}

/**
 * URL de un tile. No lleva el token: quien la use debe enviarlo en la
 * cabecera de autorización.
 */
export function getTrickplayTileUrl(
    serverUrl: string,
    itemId: string,
    mediaSourceId: string,
    width: number,
    tileIndex: number
): string {
    const base = serverUrl.replace(/\/+$/, '');
    const query = new URLSearchParams({ mediaSourceId }).toString();

    return `${base}/Videos/${encodeURIComponent(itemId)}/Trickplay/${width}/${tileIndex}.jpg?${query}`;
}
