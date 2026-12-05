import type { TrailerInfo } from '../jellyfin/trailers';

/**
 * Idioma preferido de los tráileres (mismos valores que la preferencia de
 * vistas previas de la web). Antes en `apps/web/src/utils/trailerSelector.ts`.
 */
export type TrailerLanguage = 'es' | 'en' | 'auto';

function normalizeText(value: string): string {
    return value
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();
}

function getTrailerScore(trailer: TrailerInfo, language: TrailerLanguage): number {
    const name = normalizeText(trailer.name);

    let score = 0;

    if (/\btrailer\b/.test(name)) {
        score += 15;
    }

    if (/\bteaser\b|\bavance\b|\btv spot\b/.test(name)) {
        score -= 20;
    }

    if (language === 'es') {
        if (/\bdoblad[oa]\b|\blatino\b/.test(name)) {
            score += 35;
        }

        if (/\bespanol\b|\bespana\b/.test(name)) {
            score += 25;
        }

        if (/\bsubtitulado\b|\bsubtitulos\b/.test(name)) {
            score += 10;
        }
    }

    if (language === 'en') {
        if (/\benglish\b|\boriginal version\b|\bvo\b/.test(name)) {
            score += 35;
        }

        if (/\bsubtitled\b/.test(name)) {
            score += 10;
        }
    }

    return score;
}

/** Primero los locales (archivos en el servidor), después los de YouTube. */
function providerRank(trailer: TrailerInfo): number {
    return trailer.provider === 'local' ? 0 : 1;
}

/**
 * Orden de prueba: los tráileres locales antes que los de YouTube (V12.7d3) y,
 * dentro de cada grupo, el que mejor encaja con el idioma (si empatan, el
 * orden original).
 */
export function sortTrailers(trailers: TrailerInfo[], language: TrailerLanguage = 'auto'): TrailerInfo[] {
    return [...trailers].sort(
        (a, b) => providerRank(a) - providerRank(b) || getTrailerScore(b, language) - getTrailerScore(a, language)
    );
}
