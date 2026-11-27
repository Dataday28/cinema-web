import { useNavigate } from 'react-router-dom';
import { ListPlus } from 'lucide-react';
import { EmptyState } from '../../components/feedback/EmptyState';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { MediaGrid } from '../../components/media/MediaGrid';
import { useFavoriteItems } from '../../hooks/useFavoriteItems';
import { useFavorites } from '../../hooks/useFavorites';
import { useRetryOnReconnect } from '../../hooks/useRetryOnReconnect';

/** "Mi lista" = películas y series marcadas como favoritas en Jellyfin. */
export function MyList() {
    const navigate = useNavigate();
    const { items, isLoading, error, errorMessage, retry } = useFavoriteItems();
    const { isFavorite } = useFavorites();

    useRetryOnReconnect(retry, error);

    // Lo que se quita durante la visita desaparece al momento.
    const visibleItems = items.filter((item) => isFavorite(item));

    const renderContent = () => {
        if (isLoading) {
            return <LoadingState label="Cargando Mi lista…" />;
        }

        if (error) {
            return (
                <ErrorState
                    title="No pudimos cargar Mi lista"
                    message={errorMessage ?? undefined}
                    onRetry={retry}
                />
            );
        }

        if (visibleItems.length === 0) {
            return (
                <EmptyState
                    icon={<ListPlus size={48} />}
                    title="Tu lista está vacía"
                    description="Usa el botón + en una película o serie para guardarla aquí."
                    action={{
                        label: 'Explorar películas',
                        onClick: () => navigate('/peliculas'),
                    }}
                />
            );
        }

        return <MediaGrid items={visibleItems} label="Mi lista" />;
    };

    return (
        <main className="min-h-screen bg-[#080a0d] pt-28">
            <section
                aria-labelledby="my-list-title"
                className="space-y-6 px-4 pb-16 sm:px-8 md:px-12 lg:px-16"
            >
                <div>
                    <h1
                        id="my-list-title"
                        className="text-2xl font-bold text-white md:text-3xl"
                    >
                        Mi lista
                    </h1>

                    {!isLoading && !error && visibleItems.length > 0 && (
                        <p className="mt-1 text-sm text-white/50" aria-live="polite">
                            {visibleItems.length === 1
                                ? '1 título'
                                : `${visibleItems.length} títulos`}
                        </p>
                    )}
                </div>

                {renderContent()}
            </section>
        </main>
    );
}
