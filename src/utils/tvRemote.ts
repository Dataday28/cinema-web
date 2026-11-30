/**
 * Modo TV y teclas del mando a distancia (V10.1). Lógica pura, sin DOM.
 */

export type TvModePreference = 'auto' | 'on' | 'off';

export type RemoteAction =
    | 'back'
    | 'playPause'
    | 'play'
    | 'pause'
    | 'fastForward'
    | 'rewind';

export interface RemoteKeyInput {
    key: string;
    keyCode?: number;
    /** El foco está en un campo editable (input, textarea, select…). */
    isEditable?: boolean;
}

/**
 * Agentes de usuario de televisores y reproductores conocidos. Muchos
 * navegadores de Android TV usan el de un móvil o un PC: por eso existe la
 * opción manual en Configuración y `?tv=1`.
 */
const TV_USER_AGENT =
    /Android TV|GoogleTV|BRAVIA|SMART-TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|CrKey|\bAFT[A-Z]/i;

export function isTvUserAgent(userAgent: string): boolean {
    return TV_USER_AGENT.test(userAgent);
}

export function resolveTvMode(
    preference: TvModePreference,
    userAgent: string
): boolean {
    if (preference === 'on') return true;
    if (preference === 'off') return false;

    return isTvUserAgent(userAgent);
}

export function isTvModePreference(value: unknown): value is TvModePreference {
    return value === 'auto' || value === 'on' || value === 'off';
}

/** `?tv=1` / `?tv=0` / `?tv=auto` en la URL (pruebas desde el PC). */
export function getTvPreferenceFromSearch(search: string): TvModePreference | null {
    const value = new URLSearchParams(search).get('tv');

    if (value === '1' || value === 'on') return 'on';
    if (value === '0' || value === 'off') return 'off';
    if (value === 'auto') return 'auto';

    return null;
}

// Códigos de tecla de televisores (webOS de LG y Tizen de Samsung usan
// códigos propios; los estándar de HbbTV coinciden en los multimedia).
const BACK_KEY_CODES = new Set([461, 10009]);

const MEDIA_KEY_CODES: Record<number, RemoteAction> = {
    10252: 'playPause',
    415: 'play',
    19: 'pause',
    417: 'fastForward',
    412: 'rewind',
};

const MEDIA_KEYS: Record<string, RemoteAction> = {
    MediaPlayPause: 'playPause',
    MediaPlay: 'play',
    MediaPause: 'pause',
    MediaFastForward: 'fastForward',
    MediaRewind: 'rewind',
};

/**
 * Acción del mando para una tecla. `Escape` no se traduce: las pantallas ya
 * lo gestionan. Retroceso solo es "Atrás" fuera de campos de texto.
 */
export function getRemoteAction({
    key,
    keyCode,
    isEditable = false,
}: RemoteKeyInput): RemoteAction | null {
    if (key === 'GoBack' || key === 'BrowserBack') return 'back';
    if (key === 'Backspace') return isEditable ? null : 'back';
    if (keyCode !== undefined && BACK_KEY_CODES.has(keyCode)) return 'back';

    const mediaAction = MEDIA_KEYS[key];

    if (mediaAction) return mediaAction;

    if (keyCode !== undefined) {
        return MEDIA_KEY_CODES[keyCode] ?? null;
    }

    return null;
}

// --- Entrada raíz del historial (no salir de la app sin confirmar) --------

/** Marca la entrada del historial bajo la que se sale de la app. */
export function hasTvRootEntry(state: unknown): boolean {
    return (
        typeof state === 'object' &&
        state !== null &&
        (state as Record<string, unknown>).tvRoot === true
    );
}

export function withTvRootEntry(state: unknown): Record<string, unknown> {
    const base =
        typeof state === 'object' && state !== null
            ? (state as Record<string, unknown>)
            : {};

    return { ...base, tvRoot: true };
}

export function withoutTvRootEntry(state: unknown): unknown {
    if (!hasTvRootEntry(state)) return state;

    const rest = { ...(state as Record<string, unknown>) };

    delete rest.tvRoot;

    return rest;
}

/** Mantener pulsada izquierda/derecha en el reproductor (V10.4): un salto cada 200 ms. */
export const HOLD_SKIP_INTERVAL_MS = 200;

/**
 * Segundos de cada salto al mantener pulsado: 10 s al principio y 10 s más
 * por cada segundo pulsado (5 saltos), hasta 60 s.
 */
export function getHoldSkipSeconds(repeatCount: number): number {
    const steps = Math.floor(Math.max(0, repeatCount) / 5);

    return Math.min(60, 10 * (1 + steps));
}
