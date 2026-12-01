import {
    parseSeriesTrackPreferences,
    rememberSeriesTrackPreference,
    type SeriesTrackPreference,
    type SeriesTrackPreferences,
} from '@jellyfin-cinema/core/jellyfin/trackPreferences';

/**
 * V4.3b: idioma de audio/subtítulos elegido por serie, guardado en este
 * navegador. La lógica (elegir pista por idioma, límite de series) es la
 * compartida con la app (`@jellyfin-cinema/core/jellyfin/trackPreferences`).
 */
export {
    pickAudioTrack,
    pickSubtitleTrack,
    type SeriesTrackPreference,
} from '@jellyfin-cinema/core/jellyfin/trackPreferences';

const STORAGE_KEY = 'player-series-tracks';

function readAll(): SeriesTrackPreferences {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);

        return parseSeriesTrackPreferences(raw ? JSON.parse(raw) : null);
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
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(rememberSeriesTrackPreference(readAll(), seriesId, changes))
        );
    } catch {
        // Almacenamiento no disponible: la preferencia simplemente no se recuerda.
    }
}
