/** "1 h 52 min" o "45 min" (detalles y vista previa de la TV). */
export function formatRuntime(minutes?: number): string | undefined {
    if (!minutes) return undefined;

    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    return hours > 0 ? `${hours} h${rest ? ` ${rest} min` : ''}` : `${rest} min`;
}
