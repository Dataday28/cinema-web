import { SkeletonMediaRow } from './SkeletonMediaRow';

interface GenreRowSkeletonProps {
    count?: number;
}

/** Fila de género cargando (Inicio): misma forma que las filas reales. */
export function GenreRowSkeleton({
    count = 6,
}: GenreRowSkeletonProps) {
    return <SkeletonMediaRow count={count} />;
}
