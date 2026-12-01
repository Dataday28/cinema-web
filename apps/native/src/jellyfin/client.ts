import { configureJellyfinClient } from '@jellyfin-cinema/core/jellyfin/client';
import { classifyJellyfinError } from '@jellyfin-cinema/core/jellyfin/errors';
import { Jellyfin, type Api } from '@jellyfin/sdk';
import { Platform } from 'react-native';

/** Igual que en la web: sin límite, con el servidor colgado la app esperaría para siempre. */
const REQUEST_TIMEOUT_MS = 20_000;

let jellyfin: Jellyfin | null = null;

/**
 * Servidor activo: el de la sesión guardada o el que se está probando en el
 * login. Lo usan los servicios compartidos de `@jellyfin-cinema/core`.
 */
let activeServerUrl = '';

export function setActiveServer(serverUrl: string): void {
    activeServerUrl = serverUrl;
}

/**
 * Crea el cliente del SDK y lo registra en el núcleo compartido. Llamar una
 * vez al arrancar, con el id de dispositivo guardado.
 */
export function initJellyfin(deviceId: string): void {
    jellyfin = new Jellyfin({
        clientInfo: {
            name: 'Jellyfin Cinema',
            version: '0.1.0',
        },
        deviceInfo: {
            name: Platform.isTV ? 'Android TV' : 'Android',
            id: deviceId,
        },
    });

    configureJellyfinClient({
        createApi: (accessToken) => createApi(activeServerUrl, accessToken),
        getServerUrl: () => activeServerUrl,
    });
}

export function createApi(serverUrl: string, accessToken?: string): Api {
    if (!jellyfin) {
        throw new Error('Cliente de Jellyfin sin inicializar');
    }

    const api = jellyfin.createApi(serverUrl, accessToken);

    api.axiosInstance.defaults.timeout = REQUEST_TIMEOUT_MS;

    return api;
}

/**
 * "192.168.1.50:8096" → "http://192.168.1.50:8096" (sin barra final).
 * Si no se indica, se asume http: es lo habitual en la red local.
 */
export function normalizeServerUrl(input: string): string {
    const trimmed = input.trim().replace(/\/+$/, '');

    if (!trimmed) return '';

    return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}

/** Los tres casos que distinguen las pantallas de la prueba de concepto. */
export type ScreenErrorKind = 'unauthorized' | 'network' | 'server';

/** Usa la clasificación compartida con la web (`@jellyfin-cinema/core`). */
export function classifyError(error: unknown): ScreenErrorKind {
    const kind = classifyJellyfinError(error);

    if (kind === 'unauthorized') return 'unauthorized';
    if (kind === 'network' || kind === 'timeout') return 'network';

    return 'server';
}
