import { Platform } from 'react-native';

/**
 * Ajustes 10-foot de la TV (V12.5c). Android TV recomienda unos 48 dp de margen
 * a los lados por si la tele recorta los bordes (overscan): a la izquierda lo
 * cubre el menú lateral y a la derecha se suma al margen de cada pantalla.
 */
export const TV_SAFE_RIGHT = Platform.isTV ? 24 : 0;

/** Los textos pequeños (≤ 14) crecen 2 puntos en la TV, que se ve de lejos. */
export function tvFont(size: number): number {
    return Platform.isTV && size <= 14 ? size + 2 : size;
}

/**
 * Los bordes de foco son para el mando: en el móvil no se muestran (el foco
 * inicial de `hasTVPreferredFocus` los encendía al abrir la pantalla, V12.6a).
 * Al pulsar sí hay respuesta visual (`pressed`).
 */
export const SHOW_FOCUS = Platform.isTV;
