import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import type {
    Episode,
    Season,
} from '@jellyfin-cinema/core/types/media';

import {
    getSeasons,
    getEpisodes,
} from '@jellyfin-cinema/core/jellyfin/series';

import {
    useAuth,
} from '../context/AuthContext';

import { getJellyfinErrorMessage } from '@jellyfin-cinema/core/jellyfin/errors';

const EMPTY_SEASONS: Season[] = [];
const EMPTY_EPISODES: Episode[] = [];

interface UserSelection {
    seriesId: string;
    seasonId: string;
}

/**
 * Temporadas y episodios de una serie.
 *
 * La temporada seleccionada se deriva así:
 * 1. la que eligió el usuario en el selector (para esta serie),
 * 2. la de `preferredSeasonNumber` (p. ej. la del episodio pendiente),
 * 3. la primera temporada.
 */
export function useSeries(
    seriesId: string,
    preferredSeasonNumber?: number
) {

    const { session } = useAuth();
    const [loadedSeasons, setLoadedSeasons] =
        useState<{ seriesId: string; seasons: Season[] } | null>(null);
    const [userSelection, setUserSelection] = useState<UserSelection | null>(null);
    const [loadedEpisodes, setLoadedEpisodes] =
        useState<{ seasonId: string; episodes: Episode[] } | null>(null);
    const [isLoadingSeasons, setIsLoadingSeasons] = useState(false);
    const [isLoadingEpisodes, setIsLoadingEpisodes] = useState(false);
    const [seasonsError, setSeasonsError] = useState<string | null>(null);
    const [episodesError, setEpisodesError] = useState<string | null>(null);
    /** Incrementarlo repite la carga que falló (Reintentar / reconexión). */
    const [retryToken, setRetryToken] = useState(0);

    const retry = useCallback(() => {
        setRetryToken((token) => token + 1);
    }, []);

    // Nunca usar temporadas de otra serie mientras carga la nueva.
    const seasons =
        loadedSeasons?.seriesId === seriesId
            ? loadedSeasons.seasons
            : EMPTY_SEASONS;

    const userSeasonId =
        userSelection?.seriesId === seriesId
            ? userSelection.seasonId
            : null;

    const preferredSeasonId =
        preferredSeasonNumber !== undefined
            ? seasons.find(
                (season) => season.seasonNumber === preferredSeasonNumber
            )?.id
            : undefined;

    const selectedSeasonId =
        userSeasonId ??
        preferredSeasonId ??
        seasons[0]?.id ??
        null;

    const setSelectedSeasonId = useCallback((seasonId: string) => {
        setUserSelection({ seriesId, seasonId });
    }, [seriesId]);

    // Cargar temporadas
    useEffect(() => {

        if (!session || !seriesId) {
            return;
        }

        let cancelled = false;

        const loadSeasons = async () => {

            setIsLoadingSeasons(true);
            setSeasonsError(null);

            try {

                const result =
                    await getSeasons(
                        seriesId,
                        {
                            accessToken:
                                session.accessToken,

                            userId:
                                session.userId,
                        }
                    );

                if (!cancelled) {
                    setLoadedSeasons({ seriesId, seasons: result });
                }

            } catch (error) {

                console.error(
                    'Error cargando temporadas:',
                    error
                );

                if (!cancelled) {
                    setLoadedSeasons({ seriesId, seasons: [] });
                    setSeasonsError(
                        `No se pudieron cargar las temporadas. ${getJellyfinErrorMessage(error)}`
                    );
                }

            } finally {

                if (!cancelled) {
                    setIsLoadingSeasons(false);
                }

            }

        };

        loadSeasons();

        return () => {
            cancelled = true;
        };

    }, [seriesId, session, retryToken]);

    // Cargar episodios cuando cambia temporada
    useEffect(() => {

        if (
            !session ||
            !seriesId ||
            !selectedSeasonId
        ) {
            return;
        }

        let cancelled = false;

        const loadEpisodes = async () => {

            setIsLoadingEpisodes(true);
            setEpisodesError(null);

            try {

                const result =
                    await getEpisodes(
                        seriesId,
                        selectedSeasonId,
                        {
                            accessToken:
                                session.accessToken,

                            userId:
                                session.userId,
                        }
                    );

                if (!cancelled) {
                    setLoadedEpisodes({ seasonId: selectedSeasonId, episodes: result });
                }

            } catch (error) {

                console.error(
                    'Error cargando episodios:',
                    error
                );

                if (!cancelled) {
                    setLoadedEpisodes({ seasonId: selectedSeasonId, episodes: [] });
                    setEpisodesError(
                        `No se pudieron cargar los episodios. ${getJellyfinErrorMessage(error)}`
                    );
                }

            } finally {

                if (!cancelled) {
                    setIsLoadingEpisodes(false);
                }

            }

        };

        loadEpisodes();

        return () => {
            cancelled = true;
        };

    }, [
        seriesId,
        selectedSeasonId,
        session,
        retryToken,
    ]);

    // Episodios solo de la temporada seleccionada (nunca los de la anterior).
    const episodes =
        selectedSeasonId && loadedEpisodes?.seasonId === selectedSeasonId
            ? loadedEpisodes.episodes
            : EMPTY_EPISODES;

    // "Cargando" también antes de la primera respuesta (evita un instante de
    // "no hay episodios" al abrir).
    const seasonsPending =
        Boolean(session && seriesId) &&
        loadedSeasons?.seriesId !== seriesId;

    const episodesPending =
        selectedSeasonId !== null &&
        loadedEpisodes?.seasonId !== selectedSeasonId;

    return {
        seasons,

        selectedSeasonId,
        setSelectedSeasonId,

        episodes,

        isLoadingSeasons: isLoadingSeasons || seasonsPending,
        isLoadingEpisodes: isLoadingEpisodes || episodesPending,

        seasonsError,
        episodesError,
        error: seasonsError ?? episodesError,
        retry,
    };
}
