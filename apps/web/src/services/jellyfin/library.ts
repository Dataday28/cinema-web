import {
    getLibraryApi,
} from '@jellyfin/sdk/lib/utils/api/library-api';

import {
    BaseItemKind,
    ImageType,
    ItemFields,
    ItemFilter,
    ItemSortBy,
    SortOrder,
} from '@jellyfin/sdk/lib/generated-client/models';

import type {
    MediaItem,
} from '../../types/media';

import {
    createJellyfinApi,
} from './client';

import {
    mapMediaItem,
} from './mappers';

import { getGenreApi } from '@jellyfin/sdk/lib/utils/api/genre-api';
import {
    applySeriesFavorites,
    getSeriesIdsWithUnknownFavorite,
} from '../../utils/seriesFavorites';

interface JellyfinRequest {
    accessToken: string;
    userId: string;
}

export interface GenreMediaRequest extends JellyfinRequest {
    genreId: string;
    startIndex?: number;
    limit?: number;
}

export interface MediaPage {
    items: MediaItem[];
    totalCount: number;
}

export interface JellyfinGenre {
    id: string;
    name: string;
}

export async function getMediaByGenre({
    accessToken,
    userId,
    genreId,
    startIndex = 0,
    limit = 20,
}: GenreMediaRequest): Promise<MediaPage> {
    const api = createJellyfinApi(accessToken);

    const response = await getLibraryApi(api).getItems({
        userId,

        recursive: true,

        includeItemTypes: [
            BaseItemKind.Movie,
            BaseItemKind.Series,
        ],

        genreIds: [genreId],

        startIndex,
        limit,

        enableImages: true,
        enableUserData: true,

        fields: [
            ItemFields.Overview,
            ItemFields.Genres,
        ],

        sortBy: ['SortName'],
        sortOrder: ['Ascending'],
    });

    return {
        items: (response.data.Items ?? []).map(mapMediaItem),
        totalCount: response.data.TotalRecordCount ?? 0,
    };
}

export async function getMovies({
    accessToken,
    userId,
}: JellyfinRequest): Promise<MediaItem[]> {

    const api =
        createJellyfinApi(accessToken);

    const libraryApi =
        getLibraryApi(api);

    const response =
        await libraryApi.getItems({
            userId,

            includeItemTypes: [
                BaseItemKind.Movie,
            ],

            recursive: true,

            enableImages: true,
            enableUserData: true,

            fields: [
                ItemFields.Overview,
                ItemFields.Genres,
                ItemFields.MediaStreams,
            ],

            sortBy: [
                'SortName',
            ],

            sortOrder: [
                'Ascending',
            ],

            limit: 50,
        });

    return (response.data.Items ?? [])
        .map(mapMediaItem);
}

export async function getSeries({
    accessToken,
    userId,
}: JellyfinRequest): Promise<MediaItem[]> {

    const api =
        createJellyfinApi(accessToken);

    const response =
        await getLibraryApi(api)
            .getItems({
                userId,

                includeItemTypes: [
                    BaseItemKind.Series,
                ],

                recursive: true,

                enableImages: true,
                enableUserData: true,

                fields: [
                    ItemFields.Overview,
                    ItemFields.Genres,
                ],

                sortBy: [
                    'SortName',
                ],

                sortOrder: [
                    'Ascending',
                ],

                limit: 50,
            });

    return (response.data.Items ?? [])
        .map(mapMediaItem);
}

export async function getContinueWatching({
    accessToken,
    userId,
}: JellyfinRequest): Promise<MediaItem[]> {

    const api =
        createJellyfinApi(accessToken);

    const response =
        await getLibraryApi(api)
            .getResumeItems({
                userId,

                limit: 20,

                includeItemTypes: [
                    BaseItemKind.Movie,
                    BaseItemKind.Episode,
                ],

                enableImages: true,
                enableUserData: true,

                fields: [
                    ItemFields.Overview,
                    ItemFields.Genres,
                ],
            });
    
    const items = (response.data.Items ?? [])
        .map(mapMediaItem);

    return withSeriesFavorites(items, { accessToken, userId });
}

/**
 * Completa en los episodios si su serie está en Mi lista (una petición para
 * todas las series). Si falla, se devuelven los elementos sin ese dato: la
 * fila no debe fallar por esto.
 */
async function withSeriesFavorites(
    items: MediaItem[],
    { accessToken, userId }: JellyfinRequest
): Promise<MediaItem[]> {
    const seriesIds = getSeriesIdsWithUnknownFavorite(items);

    if (seriesIds.length === 0) {
        return items;
    }

    try {
        const response = await getLibraryApi(createJellyfinApi(accessToken)).getItems({
            userId,
            ids: seriesIds,
            enableUserData: true,
            enableImages: false,
        });

        const favoriteBySeriesId = new Map<string, boolean>();

        for (const series of response.data.Items ?? []) {
            if (series.Id) {
                favoriteBySeriesId.set(series.Id, series.UserData?.IsFavorite ?? false);
            }
        }

        return applySeriesFavorites(items, favoriteBySeriesId);
    } catch (error) {
        console.warn('No se pudo comprobar Mi lista para las series:', error);
        return items;
    }
}

export async function getRecentlyAdded({
    accessToken,
    userId,
}: JellyfinRequest): Promise<MediaItem[]> {

    const api =
        createJellyfinApi(accessToken);

    const response =
        await getLibraryApi(api)
            .getLatestMedia({
                userId,

                includeItemTypes: [
                    BaseItemKind.Movie,
                    BaseItemKind.Series,
                ],

                enableImages: true,
                enableUserData: true,

                limit: 20,

                fields: [
                    ItemFields.Overview,
                    ItemFields.Genres,
                ],
            });

    return response.data
        .map(mapMediaItem);
}

/* ---------- Páginas de biblioteca (Películas / Series) ---------- */

export type LibraryKind = 'movie' | 'series';
export type LibrarySort = 'name' | 'added' | 'released' | 'rating';
export type LibraryPlayedFilter = 'all' | 'unplayed' | 'played';

export interface LibraryQuery {
    kind: LibraryKind;
    sort: LibrarySort;
    played: LibraryPlayedFilter;
    genreId?: string;
}

const LIBRARY_ITEM_TYPES: Record<LibraryKind, BaseItemKind> = {
    movie: BaseItemKind.Movie,
    series: BaseItemKind.Series,
};

/** SortName al final como desempate estable entre páginas. */
const LIBRARY_SORTS: Record<LibrarySort, {
    sortBy: ItemSortBy[];
    sortOrder: SortOrder;
}> = {
    name: {
        sortBy: [ItemSortBy.SortName],
        sortOrder: SortOrder.Ascending,
    },
    added: {
        sortBy: [ItemSortBy.DateCreated, ItemSortBy.SortName],
        sortOrder: SortOrder.Descending,
    },
    released: {
        sortBy: [ItemSortBy.PremiereDate, ItemSortBy.ProductionYear, ItemSortBy.SortName],
        sortOrder: SortOrder.Descending,
    },
    rating: {
        sortBy: [ItemSortBy.CommunityRating, ItemSortBy.SortName],
        sortOrder: SortOrder.Descending,
    },
};

const PLAYED_FILTERS: Record<LibraryPlayedFilter, ItemFilter[] | undefined> = {
    all: undefined,
    unplayed: [ItemFilter.IsUnplayed],
    played: [ItemFilter.IsPlayed],
};

export async function getLibraryPage(
    query: LibraryQuery,
    { accessToken, userId }: JellyfinRequest,
    startIndex: number,
    limit: number
): Promise<MediaPage> {
    const api = createJellyfinApi(accessToken);
    const sort = LIBRARY_SORTS[query.sort];

    const response = await getLibraryApi(api).getItems({
        userId,
        recursive: true,
        includeItemTypes: [LIBRARY_ITEM_TYPES[query.kind]],

        genreIds: query.genreId ? [query.genreId] : undefined,
        filters: PLAYED_FILTERS[query.played],

        sortBy: sort.sortBy,
        sortOrder: sort.sortBy.map(() => sort.sortOrder),

        startIndex,
        limit,
        enableTotalRecordCount: true,

        enableImages: true,
        enableUserData: true,
        fields: [
            ItemFields.Overview,
            ItemFields.Genres,
        ],
    });

    return {
        items: (response.data.Items ?? [])
            .filter((item) => item.Id)
            .map(mapMediaItem),
        totalCount: response.data.TotalRecordCount ?? 0,
    };
}

/**
 * Destacados para el carrusel del Hero de Películas/Series: selección
 * aleatoria (como Inicio), distinta en cada visita.
 */
export async function getFeaturedLibraryItems(
    kind: LibraryKind,
    { accessToken, userId }: JellyfinRequest,
    limit = 8
): Promise<MediaItem[]> {
    const api = createJellyfinApi(accessToken);

    const response = await getLibraryApi(api).getItems({
        userId,
        recursive: true,
        includeItemTypes: [LIBRARY_ITEM_TYPES[kind]],
        sortBy: [ItemSortBy.Random],
        limit,
        // Solo títulos con fondo: el Hero lo necesita.
        imageTypes: [ImageType.Backdrop],
        enableImages: true,
        enableUserData: true,
        fields: [
            ItemFields.Overview,
            ItemFields.Genres,
        ],
    });

    return (response.data.Items ?? [])
        .filter((item) => item.Id)
        .map(mapMediaItem);
}

/** Límite de "Mi lista" en una sola petición (las listas personales son cortas). */
const FAVORITES_LIMIT = 500;

/** "Mi lista": películas y series marcadas como favoritas en Jellyfin. */
export async function getFavorites({
    accessToken,
    userId,
}: JellyfinRequest): Promise<MediaPage> {
    const api = createJellyfinApi(accessToken);

    const response = await getLibraryApi(api).getItems({
        userId,
        recursive: true,
        includeItemTypes: [
            BaseItemKind.Movie,
            BaseItemKind.Series,
        ],
        filters: [ItemFilter.IsFavorite],
        sortBy: [ItemSortBy.SortName],
        sortOrder: [SortOrder.Ascending],
        limit: FAVORITES_LIMIT,
        enableTotalRecordCount: true,
        enableImages: true,
        enableUserData: true,
        fields: [
            ItemFields.Overview,
            ItemFields.Genres,
        ],
    });

    return {
        items: (response.data.Items ?? [])
            .filter((item) => item.Id)
            .map(mapMediaItem),
        totalCount: response.data.TotalRecordCount ?? 0,
    };
}

/** Títulos similares (para recomendar al terminar una película). */
export async function getSimilarItems(
    itemId: string,
    {
        accessToken,
        userId,
    }: JellyfinRequest,
    limit = 6
): Promise<MediaItem[]> {
    const api = createJellyfinApi(accessToken);

    const response = await getLibraryApi(api).getSimilarItems({
        itemId,
        userId,
        limit,
        fields: [
            ItemFields.Overview,
            ItemFields.Genres,
        ],
    });

    return (response.data.Items ?? [])
        .filter((item) =>
            item.Id &&
            (item.Type === 'Movie' || item.Type === 'Series')
        )
        .map(mapMediaItem);
}

export async function getGenres(
    {
        accessToken,
        userId,
    }: JellyfinRequest,
    /** Por defecto, géneros de películas y series. */
    kind?: LibraryKind
): Promise<JellyfinGenre[]> {
    const api = createJellyfinApi(accessToken);

    const response = await getGenreApi(api).getGenres({
        userId,
        includeItemTypes: kind
            ? [LIBRARY_ITEM_TYPES[kind]]
            : [
                BaseItemKind.Movie,
                BaseItemKind.Series,
            ],
        sortBy: [ItemSortBy.SortName],
    });

    return (response.data.Items ?? [])
        .filter((genre) => genre.Id && genre.Name)
        .map((genre) => ({
            id: genre.Id!,
            name: genre.Name!,
        }));
}