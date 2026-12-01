import type {
    MediaItem,
} from '@jellyfin-cinema/core/types/media';

import {
    useSeries,
} from '../../hooks/useSeries';

import {
    SeasonSelector,
} from './SeasonSelector';

import {
    EpisodeList,
} from './EpisodeList';

import { LoadingState } from '../feedback/LoadingState';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';

function SectionError({
    message,
    onRetry,
}: {
    message: string;
    onRetry: () => void;
}) {
    return (
        <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
            <span>{message}</span>

            <button
                type="button"
                onClick={onRetry}
                className="cursor-pointer rounded bg-white/15 px-3 py-1.5 font-semibold text-white hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
                Reintentar
            </button>
        </div>
    );
}

interface SeriesDetailsProps {
    series: MediaItem;
    /** Temporada a mostrar al abrir (la del episodio pendiente). */
    preferredSeasonNumber?: number;
    /** Episodio que reproducirá el botón principal, para resaltarlo. */
    highlightEpisodeId?: string;
}

export function SeriesDetails({
    series,
    preferredSeasonNumber,
    highlightEpisodeId,
}: SeriesDetailsProps) {

    const {
        seasons,
        selectedSeasonId,
        setSelectedSeasonId,
        episodes,
        isLoadingSeasons,
        isLoadingEpisodes,
        seasonsError,
        episodesError,
        retry,
    } = useSeries(series.id, preferredSeasonNumber);

    useRetryOnReconnect(retry, seasonsError !== null || episodesError !== null);

    if (isLoadingSeasons) {
        return (
            <section className="px-4 pb-10 sm:px-8">
                <LoadingState label="Cargando temporadas…" />
            </section>
        );
    }

    if (seasonsError) {
        return (
            <section className="px-4 pb-10 sm:px-8">
                <SectionError message={seasonsError} onRetry={retry} />
            </section>
        );
    }

    if (seasons.length === 0) {
        return (
            <section className="px-4 pb-10 sm:px-8">
                <p className="text-gray-400">
                    Esta serie todavía no tiene episodios disponibles.
                </p>
            </section>
        );
    }

    return (
        <section className="px-4 pb-10 sm:px-8">

            <div
                className="
                    mb-6
                    flex
                    items-center
                    justify-between
                    "
            >
                <h2 className="text-2xl font-semibold">
                    Episodios
                </h2>

                {seasons.length > 0 && (
                    <SeasonSelector
                        seasons={seasons}
                        selectedSeasonId={
                            selectedSeasonId
                        }
                        onChange={
                            setSelectedSeasonId
                        }
                    />
                )}

            </div>

            {isLoadingEpisodes ? (

                <LoadingState label="Cargando episodios…" />

            ) : episodesError ? (

                <SectionError message={episodesError} onRetry={retry} />

            ) : episodes.length === 0 ? (

                <p className="text-gray-400">
                    No hay episodios en esta temporada.
                </p>

            ) : (

                <EpisodeList
                    episodes={episodes}
                    highlightEpisodeId={highlightEpisodeId}
                />

            )}

        </section>
    );
}