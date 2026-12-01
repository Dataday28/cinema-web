import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Film, SearchX, Tv } from 'lucide-react';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { HeroCarousel } from '../../components/hero/HeroCarousel';
import { LibraryFilters } from '../../components/library/LibraryFilters';
import { LIBRARY_TEXTS, SORT_LABELS } from '@jellyfin-cinema/core/jellyfin/libraryLabels';
import { MediaGrid } from '../../components/media/MediaGrid';
import { useFeaturedLibraryItems } from '../../hooks/useFeaturedLibraryItems';
import { useLibraryGenres } from '../../hooks/useLibraryGenres';
import { useLibraryItems } from '../../hooks/useLibraryItems';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';
import type {
    LibraryKind,
    LibraryPlayedFilter,
    LibrarySort,
} from '@jellyfin-cinema/core/jellyfin/library';

const DEFAULT_SORT: LibrarySort = 'added';
const DEFAULT_PLAYED: LibraryPlayedFilter = 'all';

function isSort(value: string | null): value is LibrarySort {
    return value !== null && value in SORT_LABELS;
}

function isPlayedFilter(value: string | null): value is LibraryPlayedFilter {
    return value === 'all' || value === 'unplayed' || value === 'played';
}

interface LibraryPageProps {
    kind: LibraryKind;
}

/**
 * Página de Películas o Series: Hero + filtros + cuadrícula con carga
 * progresiva. Los filtros viven en la URL (?genero=&orden=&estado=) para que
 * se conserven al volver atrás o recargar.
 */
export function LibraryPage({ kind }: LibraryPageProps) {
    const texts = LIBRARY_TEXTS[kind];
    const [searchParams, setSearchParams] = useSearchParams();

    const sortParam = searchParams.get('orden');
    const playedParam = searchParams.get('estado');

    const sort = isSort(sortParam) ? sortParam : DEFAULT_SORT;
    const played = isPlayedFilter(playedParam) ? playedParam : DEFAULT_PLAYED;
    const genreId = searchParams.get('genero') ?? undefined;

    const isFiltered =
        sort !== DEFAULT_SORT ||
        played !== DEFAULT_PLAYED ||
        genreId !== undefined;

    const updateParam = (name: string, value?: string, defaultValue?: string) => {
        setSearchParams((current) => {
            const next = new URLSearchParams(current);

            if (!value || value === defaultValue) {
                next.delete(name);
            } else {
                next.set(name, value);
            }

            return next;
        }, { replace: true });
    };

    const featured = useFeaturedLibraryItems(kind);
    const hasHero = featured.length > 0;
    const genres = useLibraryGenres(kind);

    const {
        items,
        totalCount,
        isLoading,
        error,
        errorMessage,
        hasMore,
        isLoadingMore,
        loadMoreError,
        loadMore,
        retry,
    } = useLibraryItems({ kind, sort, played, genreId });

    // Tras un corte de conexión, recargar solo si la página quedó en error.
    useRetryOnReconnect(retry, error);
    useRetryOnReconnect(() => void loadMore(), loadMoreError);

    // Carga progresiva: pedir la siguiente página antes de llegar al final.
    const sentinelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const sentinel = sentinelRef.current;

        if (!sentinel || !hasMore || isLoadingMore || loadMoreError) {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    void loadMore();
                }
            },
            { rootMargin: '800px 0px' }
        );

        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [hasMore, isLoadingMore, loadMoreError, loadMore]);

    const resetFilters = () => {
        setSearchParams(new URLSearchParams(), { replace: true });
    };

    const renderContent = () => {
        if (isLoading) {
            return <LoadingState label={texts.loading} />;
        }

        if (error) {
            return (
                <ErrorState
                    title={texts.errorTitle}
                    message={errorMessage ?? undefined}
                    onRetry={retry}
                />
            );
        }

        if (items.length === 0) {
            return isFiltered ? (
                <EmptyState
                    icon={<SearchX size={48} />}
                    title="No hay resultados con estos filtros"
                    description="Prueba con otro género o estado."
                    action={{ label: 'Limpiar filtros', onClick: resetFilters }}
                />
            ) : (
                <EmptyState
                    icon={kind === 'movie' ? <Film size={48} /> : <Tv size={48} />}
                    title={texts.emptyTitle}
                    description={texts.emptyDescription}
                    action={{ label: 'Volver a cargar', onClick: retry }}
                />
            );
        }

        return (
            <>
                <MediaGrid items={items} label={texts.title} />

                <div ref={sentinelRef} aria-hidden="true" />

                {isLoadingMore && (
                    <LoadingState label="Cargando más títulos…" />
                )}

                {loadMoreError && (
                    <div className="flex justify-center py-10">
                        <button
                            type="button"
                            onClick={() => void loadMore()}
                            className="
                                cursor-pointer
                                rounded-3xl
                                border border-white/20
                                bg-white/10
                                px-5 py-3
                                text-sm text-white
                                hover:bg-white/20
                                focus:outline-none
                                focus-visible:ring-2
                                focus-visible:ring-sky-400
                            "
                        >
                            No se pudieron cargar más títulos. Reintentar
                        </button>
                    </div>
                )}
            </>
        );
    };

    return (
        <main className="min-h-screen bg-[#080a0d]">
            <HeroCarousel items={featured} />

            <section
                aria-labelledby="library-title"
                className={`
                    relative z-10
                    space-y-6
                    px-4 pb-16 sm:px-8 md:px-12 lg:px-16
                    ${hasHero ? '-mt-6' : 'pt-28'}
                `}
            >
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1
                            id="library-title"
                            className="text-2xl font-bold text-white md:text-3xl"
                        >
                            {texts.title}
                        </h1>

                        {!isLoading && !error && (
                            <p className="mt-1 text-sm text-white/50" aria-live="polite">
                                {totalCount === 1
                                    ? '1 título'
                                    : `${totalCount.toLocaleString('es')} títulos`}
                            </p>
                        )}
                    </div>

                    <LibraryFilters
                        genres={genres}
                        genreId={genreId}
                        sort={sort}
                        played={played}
                        playedLabels={texts.played}
                        isFiltered={isFiltered}
                        onGenreChange={(value) => updateParam('genero', value)}
                        onSortChange={(value) => updateParam('orden', value, DEFAULT_SORT)}
                        onPlayedChange={(value) => updateParam('estado', value, DEFAULT_PLAYED)}
                        onReset={resetFilters}
                    />
                </div>

                {renderContent()}
            </section>
        </main>
    );
}
