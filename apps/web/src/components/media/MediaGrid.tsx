import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { MediaCard, type MediaCardPrimaryAction } from './MediaCard';
import { useTouchUi } from '../../hooks/useTouchUi';

interface MediaGridProps {
    items: MediaItem[];
    /** Nombre accesible de la cuadrícula (p. ej. "Películas"). */
    label: string;
    primaryAction?: MediaCardPrimaryAction;
}

/**
 * Cuadrícula de MediaCard. `data-media-row` + `data-media-grid` permiten la
 * navegación con flechas (utils/mediaNavegation.ts): izquierda/derecha en
 * orden y arriba/abajo por filas visuales.
 */
export function MediaGrid({
    items,
    label,
    primaryAction = 'details',
}: MediaGridProps) {
    // Móvil: pósters (V11.1) → más columnas; con imagen horizontal, 2.
    const posters = useTouchUi();

    return (
        <div
            role="list"
            aria-label={label}
            data-media-row="true"
            data-media-grid="true"
            // Móvil: 2 columnas (con mínimo de 240 px salía 1 sola a 360 px).
            className={`
                grid
                gap-x-2
                gap-y-4
                sm:gap-x-3
                sm:gap-y-6
                ${posters
                    ? 'grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(140px,1fr))]'
                    : 'grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]'
                }
            `}
        >
            {items.map((item) => (
                <div
                    role="listitem"
                    key={item.episodeId ?? item.id}
                >
                    <MediaCard
                        item={item}
                        primaryAction={primaryAction}
                        fluid
                    />
                </div>
            ))}
        </div>
    );
}
