import type { AudioTrack, SubtitleTrack } from '../types/playback';

/**
 * Idioma de audio/subtítulos elegido por serie (V4.3b en la web, V12.4 en la
 * app), para aplicarlo a los siguientes episodios. Se guarda el idioma (no el
 * índice de pista, que cambia entre archivos). Solo preferencias de UI: nada
 * sensible. Funciones puras: cada app lo guarda en su almacenamiento.
 */
export interface SeriesTrackPreference {
    audioLanguage?: string;
    /** null = subtítulos desactivados; undefined = sin preferencia. */
    subtitleLanguage?: string | null;
    subtitleForced?: boolean;
}

export type SeriesTrackPreferences = Record<string, SeriesTrackPreference>;

/** Series recordadas como máximo (las menos recientes se olvidan). */
export const MAX_SERIES_TRACK_PREFERENCES = 50;

/** Valida lo leído del almacenamiento (puede estar corrupto o ser de otra versión). */
export function parseSeriesTrackPreferences(value: unknown): SeriesTrackPreferences {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as SeriesTrackPreferences) : {};
}

/**
 * Preferencias con los cambios de una serie, que pasa a ser la más reciente
 * (el orden de las claves sirve de "uso reciente"). Sin modificar el original.
 */
export function rememberSeriesTrackPreference(
    all: SeriesTrackPreferences,
    seriesId: string,
    changes: SeriesTrackPreference,
    max = MAX_SERIES_TRACK_PREFERENCES
): SeriesTrackPreferences {
    const { [seriesId]: previous, ...rest } = all;
    const next: SeriesTrackPreferences = { ...rest, [seriesId]: { ...previous, ...changes } };
    const keys = Object.keys(next);

    for (const key of keys.slice(0, Math.max(0, keys.length - max))) {
        delete next[key];
    }

    return next;
}

function sameLanguage(a?: string, b?: string): boolean {
    return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

/** Índice de la pista de audio en el idioma preferido, si existe. */
export function pickAudioTrack(
    tracks: AudioTrack[],
    preference?: SeriesTrackPreference
): number | undefined {
    if (!preference?.audioLanguage) {
        return undefined;
    }

    const matches = tracks.filter((track) =>
        sameLanguage(track.language, preference.audioLanguage)
    );

    return (matches.find((track) => track.isDefault) ?? matches[0])?.index;
}

/** Índice del subtítulo en el idioma preferido (respetando "forzados"). */
export function pickSubtitleTrack(
    tracks: SubtitleTrack[],
    preference?: SeriesTrackPreference
): number | undefined {
    if (!preference?.subtitleLanguage) {
        return undefined;
    }

    const matches = tracks.filter((track) =>
        sameLanguage(track.language, preference.subtitleLanguage ?? undefined)
    );

    const sameKind = matches.filter((track) =>
        track.isForced === (preference.subtitleForced ?? false)
    );

    return (sameKind[0] ?? matches[0])?.index;
}
