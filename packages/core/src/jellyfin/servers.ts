/**
 * Servidores de Jellyfin recordados (V6.5 en la web, V12.2 en la app): el
 * activo y los usados recientemente, para no escribir la dirección cada vez.
 * Solo datos públicos del servidor (dirección, nombre, versión): nada sensible.
 *
 * Funciones puras: cada app guarda la lista en su almacenamiento
 * (localStorage en la web, almacenamiento seguro en la app).
 */

export interface SavedServer {
    /** Dirección normalizada, sin barra final (p. ej. "http://192.168.1.10:8096"). */
    address: string;
    name?: string;
    version?: string;
    /** Fecha (ms) del último uso. */
    lastUsed: number;
}

export const MAX_SAVED_SERVERS = 10;

/** Quita espacios y barras finales; null si no parece una URL http(s). */
export function normalizeServerAddress(value: string): string | null {
    const trimmed = value.trim().replace(/\/+$/, '');

    if (!trimmed) return null;

    try {
        const url = new URL(trimmed);

        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return null;
        }

        return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
    } catch {
        return null;
    }
}

/** Valida datos leídos del almacenamiento (pueden estar corruptos o ser de otra versión). */
export function parseSavedServers(value: unknown): SavedServer[] {
    if (!Array.isArray(value)) return [];

    return value.filter(
        (server): server is SavedServer =>
            typeof server === 'object' &&
            server !== null &&
            typeof (server as { address?: unknown }).address === 'string' &&
            typeof (server as { lastUsed?: unknown }).lastUsed === 'number'
    );
}

/** Recientes, el más reciente primero (sin modificar la lista original). */
export function sortSavedServers(servers: SavedServer[]): SavedServer[] {
    return [...servers].sort((a, b) => b.lastUsed - a.lastUsed);
}

/**
 * Lista con el servidor usado ahora: primero, con su fecha de uso y los datos
 * nuevos (conserva los anteriores que no se indiquen). Máximo MAX_SAVED_SERVERS.
 */
export function rememberServer(
    servers: SavedServer[],
    server: Omit<SavedServer, 'lastUsed'>,
    now: number
): SavedServer[] {
    const previous = servers.find((item) => item.address === server.address);

    return [
        { ...previous, ...server, lastUsed: now },
        ...servers.filter((item) => item.address !== server.address),
    ].slice(0, MAX_SAVED_SERVERS);
}

/** Actualiza nombre/versión de un servidor guardado; si no está, la lista no cambia. */
export function updateServerInfo(
    servers: SavedServer[],
    address: string,
    info: { name?: string; version?: string }
): SavedServer[] {
    if (!servers.some((server) => server.address === address)) return servers;

    return servers.map((server) => (server.address === address ? { ...server, ...info } : server));
}

export function forgetServer(servers: SavedServer[], address: string): SavedServer[] {
    return servers.filter((server) => server.address !== address);
}
