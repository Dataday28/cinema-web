import {
    parseSeriesTrackPreferences,
    rememberSeriesTrackPreference,
    type SeriesTrackPreference,
    type SeriesTrackPreferences,
} from '@jellyfin-cinema/core/jellyfin/trackPreferences';
import * as SecureStore from 'expo-secure-store';

/**
 * Idioma de audio/subtítulos por serie (V12.4b), como la web (V4.3b): la
 * lógica es la de `core`; aquí solo se guarda. Se carga una vez y después se
 * lee de memoria.
 */
const STORAGE_KEY = 'player-series-tracks';

let cache: SeriesTrackPreferences | null = null;

async function load(): Promise<SeriesTrackPreferences> {
    if (cache) return cache;

    try {
        const raw = await SecureStore.getItemAsync(STORAGE_KEY);

        cache = parseSeriesTrackPreferences(raw ? JSON.parse(raw) : null);
    } catch {
        cache = {};
    }

    return cache;
}

export async function getSeriesTrackPreference(seriesId: string): Promise<SeriesTrackPreference | undefined> {
    return (await load())[seriesId];
}

export function saveSeriesTrackPreference(seriesId: string, changes: SeriesTrackPreference): void {
    void load().then((all) => {
        cache = rememberSeriesTrackPreference(all, seriesId, changes);

        SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(cache)).catch(() => {
            // Sin almacenamiento: la preferencia solo dura hasta cerrar la app.
        });
    });
}
