import type { MediaItem } from '../../types/media';
import { MediaCard, type MediaCardPrimaryAction } from './MediaCard';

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
    return (
        <div
            role="list"
            aria-label={label}
            data-media-row="true"
            data-media-grid="true"
            className="
                grid
                grid-cols-[repeat(auto-fill,minmax(240px,1fr))]
                gap-x-3
                gap-y-6
            "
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
