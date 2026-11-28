import { createContext } from 'react';

import type { TvModePreference } from '../utils/tvRemote';

export interface TvModeContextValue {
    /** Modo TV activo (preferencia manual o detección automática). */
    isTvMode: boolean;
    /** Lo que eligió el usuario en Configuración (o con `?tv=`). */
    preference: TvModePreference;
    /** El navegador parece un televisor (lo que usa "Automático"). */
    detected: boolean;
    setPreference: (preference: TvModePreference) => void;
}

/*
 * Contexto separado del Provider (TvModeProvider.tsx) y del hook
 * (hooks/useTvMode.ts) para cumplir react-refresh/only-export-components.
 */
export const TvModeContext =
    createContext<TvModeContextValue | undefined>(undefined);
