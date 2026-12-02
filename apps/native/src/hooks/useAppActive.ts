import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * `true` mientras la app está en primer plano (V12.6c): los tráileres se
 * detienen al salir de la app o bloquear la pantalla, como la web con la
 * pestaña oculta.
 */
export function useAppActive(): boolean {
    const [active, setActive] = useState(AppState.currentState === 'active');

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));

        return () => subscription.remove();
    }, []);

    return active;
}
