import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Pantallas que piden horizontal ahora mismo. Al pasar al siguiente episodio
 * el reproductor nuevo se monta antes de que se desmonte el anterior: con un
 * contador, el desmontaje del viejo no libera el giro que pidió el nuevo.
 */
let holders = 0;

/** Gira a horizontal (en cualquiera de los dos lados) mientras la pantalla esté montada. Solo móvil. */
export function useLandscapeLock(): void {
    useEffect(() => {
        if (Platform.isTV) return;

        holders += 1;

        if (holders === 1) {
            ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
        }

        return () => {
            holders -= 1;

            // Vuelve a la orientación del aparato (app.json: "default").
            if (holders === 0) {
                ScreenOrientation.unlockAsync().catch(() => {});
            }
        };
    }, []);
}
