import type { AudioTrack, SubtitleTrack } from '@jellyfin-cinema/core/types/playback';

/**
 * V4.3b: idioma de audio/subtítulos elegido por serie, para aplicarlo a los
 * siguientes episodios. Se guarda el idioma (no el índice de pista, que
 * cambia entre archivos). Solo preferencias de UI: nada sensible.
 */
export interface SeriesTrackPreference {
    audioLanguage?: string;
    /** null = subtítulos desactivados; undefined = sin preferencia. */
    subtitleLanguage?: string | null;
    subtitleForced?: boolean;
}

const STORAGE_KEY = 'player-series-tracks';
const MAX_SERIES = 50;

type PreferenceMap = Record<string, SeriesTrackPreference>;

function readAll(): PreferenceMap {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : null;

        return parsed && typeof parsed === 'object'
            ? parsed as PreferenceMap
            : {};
    } catch {
        return {};
    }
}

export function getSeriesTrackPreference(
    seriesId: string
): SeriesTrackPreference | undefined {
    return readAll()[seriesId];
}

export function saveSeriesTrackPreference(
    seriesId: string,
    changes: SeriesTrackPreference
): void {
    try {
        const all = readAll();

        // Reinsertar al final: el orden de claves sirve de "uso reciente".
        const merged = { ...all[seriesId], ...changes };
        delete all[seriesId];
        all[seriesId] = merged;

        const keys = Object.keys(all);

        for (const key of keys.slice(0, Math.max(0, keys.length - MAX_SERIES))) {
            delete all[key];
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
        // Almacenamiento no disponible: la preferencia simplemente no se recuerda.
    }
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
