import { Platform, useWindowDimensions } from 'react-native';

/**
 * Ajustes 10-foot de la TV (V12.5c). Android TV recomienda unos 48 dp de margen
 * a los lados por si la tele recorta los bordes (overscan): se suma al margen
 * de cada pantalla.
 */
export const TV_SAFE_RIGHT = Platform.isTV ? 24 : 0;

/** Margen de seguridad a cada lado del contenido de las pestañas (V12.7b, menú superior). */
export const TV_SAFE_X = TV_SAFE_RIGHT;

/** Alto del menú superior de la TV (`TvTopMenu`, V12.7b): las pestañas dejan este hueco arriba. */
export const TV_TOP_MENU_HEIGHT = Platform.isTV ? 64 : 0;

/**
 * Ancho disponible para el contenido de las pestañas: en la TV se restan los
 * márgenes de seguridad (V12.7a; antes las cuadrículas usaban toda la pantalla
 * y la última columna salía cortada).
 */
export function useContentWidth(): number {
    const { width } = useWindowDimensions();

    return width - TV_SAFE_X * 2;
}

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

/** Separación horizontal entre tarjetas en la TV (V12.7i; antes 14). */
export const TV_CARD_GAP = 10;

/**
 * Tarjetas de la TV (pósters y "Continuar viendo", V12.7i): sin borde ni
 * redondeo; resaltan por elevación. En reposo, una sombra suave; con el foco
 * se agrandan, suben un poco y la sombra crece con un halo claro (sobre el
 * fondo negro una sombra oscura sola no se vería).
 */
export const TV_CARD_SHADOW = '0px 4px 10px rgba(0, 0, 0, 0.7)';
export const TV_CARD_SHADOW_FOCUSED = '0px 12px 24px rgba(0, 0, 0, 0.85), 0px 0px 22px rgba(255, 255, 255, 0.4)';
export const TV_CARD_FOCUS_TRANSFORM = [{ scale: 1.08 }, { translateY: -4 }];
