import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SearchX } from 'lucide-react';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { MediaGrid } from '../../components/media/MediaGrid';
import { EpisodeResults } from '../../components/search/EpisodeResults';
import { MIN_SEARCH_LENGTH, useSearchResults } from '../../hooks/useSearchResults';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';
import type { SearchGroup } from '@jellyfin-cinema/core/jellyfin/search';

interface ResultSectionProps {
    id: string;
    title: string;
    group: SearchGroup;
    children: ReactNode;
}

function ResultSection({ id, title, group, children }: ResultSectionProps) {
    if (group.items.length === 0) return null;

    const hasMore = group.totalCount > group.items.length;

    return (
        <section aria-labelledby={id} className="space-y-3">
            <h2 id={id} className="text-lg font-bold text-white md:text-xl">
                {title}{' '}
                <span className="text-sm font-normal text-white/50">
                    {hasMore
                        ? `(mostrando ${group.items.length} de ${group.totalCount})`
                        : `(${group.totalCount})`}
                </span>
            </h2>

            {children}
        </section>
    );
}

/**
 * Resultados de búsqueda (/buscar?q=). El texto se escribe en el buscador
 * del Navbar, que actualiza la URL con debounce.
 */
export function Search() {
    const [searchParams] = useSearchParams();
    const query = searchParams.get('q') ?? '';
    const term = query.trim();

    const {
        isSearchable,
        results,
        isLoading,
        error,
        errorMessage,
        retry,
    } = useSearchResults(query);

    useRetryOnReconnect(retry, error);

    const totalResults = results
        ? results.movies.items.length +
          results.series.items.length +
          results.episodes.items.length
        : 0;

    const renderContent = () => {
        if (!isSearchable) {
            return (
                <EmptyState
                    icon={<SearchIcon size={48} />}
                    title="Busca películas, series o episodios"
                    description={
                        term.length > 0
                            ? `Escribe al menos ${MIN_SEARCH_LENGTH} caracteres.`
                            : 'Usa el buscador de la parte superior.'
                    }
                />
            );
        }

        if (error) {
            return (
                <ErrorState
                    title="No se pudo completar la búsqueda"
                    message={errorMessage ?? undefined}
                    onRetry={retry}
                />
            );
        }

        if (!results) {
            return <LoadingState label="Buscando…" />;
        }

        if (totalResults === 0 && !isLoading) {
            return (
                <EmptyState
                    icon={<SearchX size={48} />}
                    title={`No hay resultados para "${term}"`}
                    description="Prueba con otras palabras o revisa la ortografía."
                />
            );
        }

        return (
            <div
                aria-busy={isLoading}
                className={`space-y-10 transition-opacity ${isLoading ? 'opacity-50' : ''}`}
            >
                <ResultSection id="search-movies" title="Películas" group={results.movies}>
                    <MediaGrid items={results.movies.items} label="Películas encontradas" />
                </ResultSection>

                <ResultSection id="search-series" title="Series" group={results.series}>
                    <MediaGrid items={results.series.items} label="Series encontradas" />
                </ResultSection>

                <ResultSection id="search-episodes" title="Episodios" group={results.episodes}>
                    <EpisodeResults items={results.episodes.items} />
                </ResultSection>
            </div>
        );
    };

    // En móvil el campo de búsqueda va bajo la barra: más margen superior.
    return (
        <main className="min-h-screen bg-[#080a0d] pt-44 sm:pt-28">
            <div className="space-y-8 px-4 pb-16 sm:px-8 md:px-12 lg:px-16">
                <h1 className="text-2xl font-bold text-white md:text-3xl" aria-live="polite">
                    {isSearchable
                        ? <>Resultados para <span className="text-white/70">“{term}”</span></>
                        : 'Buscar'}
                </h1>

                {renderContent()}
            </div>
        </main>
    );
}
