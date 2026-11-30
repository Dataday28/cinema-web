import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
    getTvPreferenceFromSearch,
    isTvModePreference,
    isTvUserAgent,
    resolveTvMode,
    type TvModePreference,
} from '../utils/tvRemote';
import { TvModeContext } from './tvModeContext';

const STORAGE_KEY = 'jellyfin-web-tv-mode';

function readStoredPreference(): TvModePreference {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);

        return isTvModePreference(stored) ? stored : 'auto';
    } catch {
        return 'auto';
    }
}

function storePreference(preference: TvModePreference) {
    try {
        localStorage.setItem(STORAGE_KEY, preference);
    } catch {
        // Sin almacenamiento (modo privado): vale para esta sesión.
    }
}

/** `?tv=1` en la URL al abrir la app manda y se guarda (pruebas desde el PC). */
function getInitialPreference(): TvModePreference {
    const fromUrl = getTvPreferenceFromSearch(window.location.search);

    if (fromUrl) {
        storePreference(fromUrl);
        return fromUrl;
    }

    return readStoredPreference();
}

/**
 * Modo TV (V10.1): preferencia guardada (Automático / Activado /
 * Desactivado). Marca `<html data-tv-mode>` para estilos futuros (V10.3).
 */
export function TvModeProvider({ children }: { children: ReactNode }) {
    const [preference, setPreferenceState] = useState(getInitialPreference);
    const detected = useMemo(() => isTvUserAgent(navigator.userAgent), []);
    const isTvMode = resolveTvMode(preference, navigator.userAgent);

    const setPreference = useCallback((next: TvModePreference) => {
        storePreference(next);
        setPreferenceState(next);
    }, []);

    useEffect(() => {
        const root = document.documentElement;

        if (isTvMode) {
            root.dataset.tvMode = 'true';
        } else {
            delete root.dataset.tvMode;
        }
    }, [isTvMode]);

    const value = useMemo(() => ({
        isTvMode,
        preference,
        detected,
        setPreference,
    }), [isTvMode, preference, detected, setPreference]);

    return (
        <TvModeContext.Provider value={value}>
            {children}
        </TvModeContext.Provider>
    );
}
