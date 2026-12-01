import { Jellyfin, type Api } from '@jellyfin/sdk';
import { isAxiosError } from 'axios';
import { Platform } from 'react-native';

/** Igual que en la web: sin límite, con el servidor colgado la app esperaría para siempre. */
const REQUEST_TIMEOUT_MS = 20_000;

let jellyfin: Jellyfin | null = null;

/** Crea el cliente del SDK. Llamar una vez al arrancar, con el id de dispositivo guardado. */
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

export type JellyfinErrorKind = 'unauthorized' | 'network' | 'server';

export function classifyError(error: unknown): JellyfinErrorKind {
    if (isAxiosError(error)) {
        if (error.response?.status === 401) return 'unauthorized';
        if (!error.response) return 'network';
    }

    return 'server';
}
