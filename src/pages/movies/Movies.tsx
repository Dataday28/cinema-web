import { Film } from 'lucide-react';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { Hero } from '../../components/hero/Hero';
import { MediaRow } from '../../components/media/MediaRow';
import { useHome } from '../../hooks/useHome';

export function Movies() {
    const {
        movies,
        series,
        continueWatching,
        recentlyAdded,
        isLoading,
        error,
        hasPartialError,
        retry,
    } = useHome();

    // Si falló justo la consulta de películas, no decir "no hay películas".
    const failed =
        error !== null ||
        (movies.length === 0 && hasPartialError);

    if (isLoading) {
        return (
            <main>
                <LoadingState fullScreen label="Cargando películas…" />
            </main>
        );
    }

    if (failed) {
        return (
            <main>
                <ErrorState
                    fullScreen
                    title="No pudimos cargar las películas"
                    onRetry={retry}
                />
            </main>
        );
    }

    if (movies.length === 0) {
        return (
            <main>
                <EmptyState
                    fullScreen
                    icon={<Film size={48} />}
                    title="No hay películas"
                    description="Cuando añadas películas a Jellyfin aparecerán aquí."
                    action={{ label: 'Volver a cargar', onClick: retry }}
                />
            </main>
        );
    }

    const featured =
        recentlyAdded[0] ??
        movies[0] ??
        series[0];


    return (
        <main id="inicio" className="bg-[#1b1b1d] pt-12">

            {featured && (
                <Hero item={featured} />
            )}

            <div
                className="
                    relative
                    z-10
                    -mt-6
                    space-y-8
                    px-[4%]
                    pb-16
                    "
            >

                {recentlyAdded.length > 0 && (
                    <MediaRow
                        title="Agregadas recientemente"
                        items={recentlyAdded}
                    />
                )}

                {continueWatching.length > 0 && (
                    <MediaRow
                        title="Continuar viendo"
                        items={continueWatching}
                        primaryAction="play"
                    />
                )}

                {movies.length > 0 && (
                    <MediaRow
                        id="peliculas"
                        title="Películas"
                        items={movies}
                    />
                )}


            </div>

        </main>
    );
}