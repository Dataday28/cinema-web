import type { Api } from '@jellyfin/sdk';

/**
 * Cliente de Jellyfin configurable. Cada app lo registra al arrancar
 * (`configureJellyfinClient`) con lo que depende de su entorno:
 *
 * - la web: instancia del SDK con id de dispositivo en localStorage,
 *   servidor activo de `serverStore`, timeout e interceptores de 401/red;
 * - la app nativa: id de dispositivo en almacenamiento seguro y el servidor
 *   de la sesión guardada.
 *
 * Los servicios del núcleo solo usan `createJellyfinApi` y `getJellyfinUrl`.
 */
export interface JellyfinClientConfig {
    /** Crea la Api del SDK para el servidor activo, con el token si se da. */
    createApi: (accessToken?: string) => Api;
    /** Dirección del servidor activo, sin barra final ('' si no hay ninguno). */
    getServerUrl: () => string;
}

let config: JellyfinClientConfig | null = null;

export function configureJellyfinClient(next: JellyfinClientConfig): void {
    config = next;
}

function getConfig(): JellyfinClientConfig {
    if (!config) {
        throw new Error('Cliente de Jellyfin sin configurar: llama a configureJellyfinClient al arrancar la app.');
    }

    return config;
}

export function createJellyfinApi(accessToken?: string): Api {
    return getConfig().createApi(accessToken);
}

export function getJellyfinUrl(): string {
    return getConfig().getServerUrl();
}
