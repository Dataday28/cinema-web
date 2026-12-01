export type MediaType = 'movie' | 'series' | 'episode';

export interface MediaQuality {
    resolution?: '720p' | '1080p' | '4K';
    hdr?: 'HDR' | 'HDR10' | 'HDR10+' | 'Dolby Vision';
    audio?: string;
}

export type SubtitleSize =
    | 'small'
    | 'medium'
    | 'large';

export interface MediaItem {
    id: string;
    ParentThumbItemId?: string;
    type: MediaType;

    title: string;
    description?: string;

    year?: number;
    runtime?: number;

    image: string;
    backdrop?: string;
    landscape?: string;
    /** Póster vertical (Primary, 2:3): tarjetas en móvil. */
    poster?: string;
    logo?: string;

    progress?: number;

    /**
     * Solo para type === 'episode': `id` apunta a la serie (ver mappers.ts),
     * así que aquí se conserva el id real del episodio y su numeración.
     */
    episodeId?: string;
    seasonNumber?: number;
    episodeNumber?: number;
    /** Solo episodios: nombre de la serie (el `title` es el del episodio). */
    seriesName?: string;

    genres?: string[];
    cast?: Person[];
    director?: string;

    rating?: number;

    /**
     * Favorito en Jellyfin (= "Mi lista"). Para episodios es undefined: su
     * UserData es del episodio, y "Mi lista" guarda la serie (`id`).
     */
    isFavorite?: boolean;

    quality?: MediaQuality | undefined;
}

export interface Season {
    id: string;
    seriesId: string;

    seasonNumber: number;
    title: string;

    image?: string;
}

export interface Episode {
    id: string;

    seriesId: string;
    seasonId: string;

    seasonNumber: number;
    episodeNumber: number;

    title: string;
    description?: string;

    image?: string;

    runtime?: number;
    progress?: number;

    watched?: boolean;
}

export interface Person {
    id?: string;
    name: string;
    role?: string;
    type?: string;
    image?: string;
}

export interface MediaDetailsData extends MediaItem {
    tagline?: string;
    officialRating?: string;
    studios?: string[];
    people?: Person[];
    directors?: Person[];
    writers?: Person[];
}