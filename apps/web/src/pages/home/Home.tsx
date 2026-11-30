import { Film } from 'lucide-react';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { HeroCarousel } from '../../components/hero/HeroCarousel';
import { MediaRow } from '../../components/media/MediaRow';
import { GenreRowSkeleton } from '../../components/skeletons/GenreRowSkeleton';
import { HomeSkeleton } from '../../components/skeletons/HomeSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useFeaturedItems } from '../../hooks/useFeaturedItems';
import { useGenreCarousels } from '../../hooks/useGenreCarousel';
import { useHome } from '../../hooks/useHome';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';

export function Home() {
    const { session } = useAuth();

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

    const {
        rows: genreRows,
        pendingGenres,
        isLoading: genresLoading,
        error: genresError,
        loadMore
    } = useGenreCarousels({
        accessToken: session?.accessToken,
        userId: session?.userId,
    });

    // Tras un corte: recargar si Inicio falló entero o en parte.
    useRetryOnReconnect(retry, error !== null || hasPartialError);

    const featuredItems = useFeaturedItems(
        movies,
        series,
        8
    );

    if (isLoading) {
        return <HomeSkeleton />;
    }

    if (error) {
        return (
            <main>
                <ErrorState
                    fullScreen
                    title="No pudimos cargar tu biblioteca"
                    message={error}
                    onRetry={retry}
                />
            </main>
        );
    }

    const isLibraryEmpty =
        movies.length === 0 &&
        series.length === 0 &&
        continueWatching.length === 0 &&
        recentlyAdded.length === 0;

    // Sin contenido y sin errores parciales: biblioteca realmente vacía.
    if (isLibraryEmpty && !hasPartialError) {
        return (
            <main>
                <EmptyState
                    fullScreen
                    icon={<Film size={48} />}
                    title="Tu biblioteca está vacía"
                    description="Añade películas o series a Jellyfin y vuelve a cargar."
                    action={{ label: 'Volver a cargar', onClick: retry }}
                />
            </main>
        );
    }

    return (
        <main id="inicio" className="bg-[#080a0d]">

            <HeroCarousel items={featuredItems} />

            <div
                className="
                    relative
                    z-10
                    -mt-6
                    space-y-8
                    px-3
                    pb-16
                    "
            >

                {hasPartialError && (
                    <div
                        role="status"
                        className="
                            mx-4
                            rounded-md
                            bg-white/6
                            px-5
                            py-4
                            text-sm
                            text-white/70
                            sm:mx-8
                            md:mx-12
                            lg:mx-16
                        "
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span>
                                Algunas secciones no pudieron cargarse.
                            </span>

                            <button
                                type="button"
                                onClick={retry}
                                className="
                                cursor-pointer
                                font-semibold
                                text-white
                                hover:underline
                            "
                            >
                                Reintentar
                            </button>
                        </div>
                    </div>
                )}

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

                {series.length > 0 && (
                    <MediaRow
                        id="series"
                        title="Series"
                        items={series}
                    />
                )}

                <section className="space-y-8" aria-label="Explorar por género">
                    {genreRows.map((row) => (
                        <MediaRow
                            key={row.id}
                            id={`genre-${row.id}`}
                            title={row.title}
                            items={row.items}
                            hasMore={row.hasMore}
                            isLoadingMore={row.isLoadingMore}
                            loadError={row.loadError}
                            onLoadMore={() => loadMore(row.id)}
                        />
                    ))}

                    {genresLoading && (
                        <div className="space-y-8">
                            {Array.from(
                                { length: Math.min(pendingGenres || 2, 4) },
                                (_, index) => (
                                    <GenreRowSkeleton key={index} />
                                )
                            )}
                        </div>
                    )}

                    {genresError && (
                        <p role="status" className="px-[4%] text-sm text-yellow-400/80">
                            {genresError}
                        </p>
                    )}
                </section>

            </div>

        </main>
    );
}