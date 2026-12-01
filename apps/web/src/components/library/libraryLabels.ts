import type {
    LibraryKind,
    LibraryPlayedFilter,
    LibrarySort,
} from '@jellyfin-cinema/core/jellyfin/library';

export const SORT_LABELS: Record<LibrarySort, string> = {
    added: 'Agregados recientemente',
    name: 'Título (A-Z)',
    released: 'Fecha de estreno',
    rating: 'Valoración',
};

/** Textos de cada biblioteca (género gramatical incluido). */
export const LIBRARY_TEXTS: Record<LibraryKind, {
    title: string;
    loading: string;
    errorTitle: string;
    emptyTitle: string;
    emptyDescription: string;
    played: Record<LibraryPlayedFilter, string>;
}> = {
    movie: {
        title: 'Películas',
        loading: 'Cargando películas…',
        errorTitle: 'No pudimos cargar las películas',
        emptyTitle: 'No hay películas',
        emptyDescription: 'Cuando añadas películas a Jellyfin aparecerán aquí.',
        played: {
            all: 'Todas',
            unplayed: 'No vistas',
            played: 'Vistas',
        },
    },
    series: {
        title: 'Series',
        loading: 'Cargando series…',
        errorTitle: 'No pudimos cargar las series',
        emptyTitle: 'No hay series',
        emptyDescription: 'Cuando añadas series a Jellyfin aparecerán aquí.',
        played: {
            all: 'Todas',
            unplayed: 'Sin terminar',
            played: 'Terminadas',
        },
    },
};
