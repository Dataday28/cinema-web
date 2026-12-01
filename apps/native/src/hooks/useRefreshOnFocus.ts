import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/**
 * Número que aumenta cada vez que la pantalla vuelve a tener el foco de
 * navegación (no la primera vez): las pantallas lo usan para recargar datos
 * que pudieron cambiar en otra (progreso tras reproducir, Mi lista…).
 */
export function useRefreshOnFocus(): number {
    const [refreshKey, setRefreshKey] = useState(0);
    const firstFocus = useRef(true);

    useFocusEffect(
        useCallback(() => {
            if (firstFocus.current) {
                firstFocus.current = false;
                return;
            }

            setRefreshKey((key) => key + 1);
        }, [])
    );

    return refreshKey;
}
