import type { ChangeEvent, ReactNode } from 'react';
import type {
    JellyfinGenre,
    LibraryPlayedFilter,
    LibrarySort,
} from '@jellyfin-cinema/core/jellyfin/library';
import { SORT_LABELS } from '@jellyfin-cinema/core/jellyfin/libraryLabels';

interface FilterSelectProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    children: ReactNode;
    /** Clases extra del contenedor (p. ej. ocupar las dos columnas en móvil). */
    className?: string;
}

function FilterSelect({
    label,
    value,
    onChange,
    children,
    className = '',
}: FilterSelectProps) {
    return (
        <label className={`flex min-w-0 flex-col gap-1 text-xs font-medium text-white/60 ${className}`}>
            {label}
            <select
                value={value}
                onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                    onChange(event.target.value)
                }
                className="
                    h-10 w-full
                    pointer-coarse:h-11
                    sm:w-auto sm:min-w-44
                    cursor-pointer
                    rounded-md
                    border border-white/15
                    bg-[#16181c]
                    px-3
                    text-sm text-white
                    hover:border-white/30
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-sky-400
                "
            >
                {children}
            </select>
        </label>
    );
}

interface LibraryFiltersProps {
    genres: JellyfinGenre[];
    genreId?: string;
    sort: LibrarySort;
    played: LibraryPlayedFilter;
    /** Etiquetas en femenino/masculino según la biblioteca ("Vistas"/"Vistos"). */
    playedLabels: Record<LibraryPlayedFilter, string>;
    isFiltered: boolean;
    onGenreChange: (genreId?: string) => void;
    onSortChange: (sort: LibrarySort) => void;
    onPlayedChange: (played: LibraryPlayedFilter) => void;
    onReset: () => void;
}

export function LibraryFilters({
    genres,
    genreId,
    sort,
    played,
    playedLabels,
    isFiltered,
    onGenreChange,
    onSortChange,
    onPlayedChange,
    onReset,
}: LibraryFiltersProps) {
    return (
        <div
            role="group"
            aria-label="Filtros"
            // Móvil: género a todo el ancho y orden/estado en dos columnas
            // (antes cada filtro ocupaba su propia fila).
            className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap sm:gap-3"
        >
            <FilterSelect
                className="col-span-2"
                label="Género"
                value={genreId ?? ''}
                onChange={(value) => onGenreChange(value || undefined)}
            >
                <option value="">Todos los géneros</option>
                {genres.map((genre) => (
                    <option key={genre.id} value={genre.id}>
                        {genre.name}
                    </option>
                ))}
            </FilterSelect>

            <FilterSelect
                label="Ordenar por"
                value={sort}
                onChange={(value) => onSortChange(value as LibrarySort)}
            >
                {(Object.keys(SORT_LABELS) as LibrarySort[]).map((key) => (
                    <option key={key} value={key}>
                        {SORT_LABELS[key]}
                    </option>
                ))}
            </FilterSelect>

            <FilterSelect
                label="Estado"
                value={played}
                onChange={(value) => onPlayedChange(value as LibraryPlayedFilter)}
            >
                {(Object.keys(playedLabels) as LibraryPlayedFilter[]).map((key) => (
                    <option key={key} value={key}>
                        {playedLabels[key]}
                    </option>
                ))}
            </FilterSelect>

            {isFiltered && (
                <button
                    type="button"
                    onClick={onReset}
                    className="
                        col-span-2
                        h-10
                        pointer-coarse:h-11
                        cursor-pointer
                        rounded-md
                        px-3
                        text-sm font-medium text-white/80
                        hover:bg-white/10 hover:text-white
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-sky-400
                    "
                >
                    Limpiar filtros
                </button>
            )}
        </div>
    );
}
