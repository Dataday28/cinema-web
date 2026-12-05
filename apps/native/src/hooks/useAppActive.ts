import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useScreensaverActive } from '../context/Screensaver';

/**
 * `true` mientras la app está en primer plano (V12.6c): los tráileres se
 * detienen al salir de la app o bloquear la pantalla, como la web con la
 * pestaña oculta. TV (V12.7k): tampoco con el salvapantallas.
 */
export function useAppActive(): boolean {
    const [active, setActive] = useState(AppState.currentState === 'active');

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));

        return () => subscription.remove();
    }, []);

    const screensaver = useScreensaverActive();

    return active && !screensaver;
}
