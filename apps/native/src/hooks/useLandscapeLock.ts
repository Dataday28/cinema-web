import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Orientación en el móvil: la app va en vertical y solo el reproductor en
 * horizontal. En la TV no se toca (app.json deja "default": la TV es apaisada
 * y declarar vertical en el manifiesto le afectaría).
 */
const lockPortrait = () => ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
const lockLandscape = () => ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});

/**
 * Pantallas que piden horizontal ahora mismo. Al pasar al siguiente episodio
 * el reproductor nuevo se monta antes de que se desmonte el anterior: con un
 * contador, el desmontaje del viejo no devuelve la app a vertical.
 */
let holders = 0;

/** Toda la app en vertical (móvil). Llamar una vez en el layout raíz. */
export function usePortraitApp(): void {
    useEffect(() => {
        if (Platform.isTV || holders > 0) return;

        lockPortrait();
    }, []);
}

/** Horizontal (en cualquiera de los dos lados) mientras la pantalla esté montada. Solo móvil. */
export function useLandscapeLock(): void {
    useEffect(() => {
        if (Platform.isTV) return;

        holders += 1;

        if (holders === 1) lockLandscape();

        return () => {
            holders -= 1;

            if (holders === 0) lockPortrait();
        };
    }, []);
}
