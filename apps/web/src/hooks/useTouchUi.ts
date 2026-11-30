import { useCanHover } from './useBrowserState';
import { useTvMode } from './useTvMode';

/**
 * `true` si toca la interfaz táctil (V9.3–V9.4): sin hover y fuera del modo
 * TV. Los televisores suelen informar `hover: none`, pero con el mando (o el
 * cursor de su navegador) les sirve la interfaz de escritorio (V10.3).
 */
export function useTouchUi(): boolean {
    const canHover = useCanHover();
    const { isTvMode } = useTvMode();

    return !canHover && !isTvMode;
}
