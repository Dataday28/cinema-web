import { useContext } from 'react';

import { TvModeContext } from '../context/tvModeContext';

/** Modo TV y su preferencia: `{ isTvMode, preference, detected, setPreference }`. */
export function useTvMode() {
    const context = useContext(TvModeContext);

    if (!context) {
        throw new Error(
            'useTvMode debe utilizarse dentro de TvModeProvider'
        );
    }

    return context;
}
