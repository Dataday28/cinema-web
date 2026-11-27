import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import type {
    Episode,
    Season,
} from '../types/media';

import {
    getSeasons,
    getEpisodes,
} from '../services/jellyfin/series';

import {
    useAuth,
} from '../context/AuthContext';

const EMPTY_SEASONS: Season[] = [];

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
    const [episodes, setEpisodes] = useState<Episode[]>([]);
    const [isLoadingSeasons, setIsLoadingSeasons] = useState(false);
    const [isLoadingEpisodes, setIsLoadingEpisodes] = useState(false);
    const [error, setError] = useState<string | null>(null);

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
            setError(null);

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
                    setError(
                        'No se pudieron cargar las temporadas.'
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

    }, [seriesId, session]);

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
            setError(null);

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
                    setEpisodes(result);
                }

            } catch (error) {

                console.error(
                    'Error cargando episodios:',
                    error
                );

                if (!cancelled) {
                    setEpisodes([]);
                    setError(
                        'No se pudieron cargar los episodios.'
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
    ]);

    return {
        seasons,

        selectedSeasonId,
        setSelectedSeasonId,

        episodes,

        isLoadingSeasons,
        isLoadingEpisodes,

        error,
    };
}
