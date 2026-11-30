/**
 * Servidores de Jellyfin guardados en este navegador (V6.5): el activo y los
 * usados recientemente, para no tener que escribir la dirección cada vez.
 * Solo datos públicos del servidor (dirección, nombre, versión): nada sensible.
 */

export interface SavedServer {
    /** Dirección normalizada, sin barra final (p. ej. "http://192.168.1.10:8096"). */
    address: string;
    name?: string;
    version?: string;
    /** Fecha (ms) del último uso. */
    lastUsed: number;
}

interface ServerStoreData {
    active: string | null;
    servers: SavedServer[];
}

const STORAGE_KEY = 'jellyfin-servers';
const MAX_SERVERS = 10;

/** Dirección de build (.env), si existe: sugerencia y migración. */
export const DEFAULT_SERVER_URL: string | undefined =
    normalizeServerAddress(import.meta.env.VITE_JELLYFIN_URL ?? '') ?? undefined;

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

function read(): ServerStoreData {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) as Partial<ServerStoreData> : null;

        if (parsed && Array.isArray(parsed.servers)) {
            return {
                active: typeof parsed.active === 'string' ? parsed.active : null,
                servers: parsed.servers.filter(
                    (server): server is SavedServer =>
                        typeof server?.address === 'string'
                ),
            };
        }
    } catch {
        // Datos corruptos o almacenamiento no disponible: empezar de cero.
    }

    return { active: null, servers: [] };
}

function write(data: ServerStoreData) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
        // Sin almacenamiento: solo dura esta visita.
    }
}

/**
 * Migración desde la versión con URL fija: si ya había sesión iniciada y
 * una URL de build, ese era el servidor en uso → se guarda como activo para
 * no pedir la dirección a quien ya estaba usando la app.
 */
function migrateFromBuildUrl(data: ServerStoreData): ServerStoreData {
    if (data.active || !DEFAULT_SERVER_URL) return data;

    let hadSession = false;

    try {
        hadSession = localStorage.getItem('jellyfin-session') !== null;
    } catch {
        // Sin almacenamiento.
    }

    if (!hadSession) return data;

    const migrated: ServerStoreData = {
        active: DEFAULT_SERVER_URL,
        servers: [
            { address: DEFAULT_SERVER_URL, lastUsed: Date.now() },
            ...data.servers.filter((server) => server.address !== DEFAULT_SERVER_URL),
        ],
    };

    write(migrated);

    return migrated;
}

let cache: ServerStoreData | null = null;

function getData(): ServerStoreData {
    cache ??= migrateFromBuildUrl(read());

    return cache;
}

export function getActiveServerAddress(): string | null {
    return getData().active;
}

export function getActiveServer(): SavedServer | null {
    const data = getData();

    return data.servers.find((server) => server.address === data.active) ?? null;
}

/** Recientes, el más reciente primero. */
export function getSavedServers(): SavedServer[] {
    return [...getData().servers].sort((a, b) => b.lastUsed - a.lastUsed);
}

/** Guarda el servidor como activo y lo pone primero en recientes. */
export function saveActiveServer(server: Omit<SavedServer, 'lastUsed'>) {
    const data = getData();
    const previous = data.servers.find((item) => item.address === server.address);

    const updated: SavedServer = {
        ...previous,
        ...server,
        lastUsed: Date.now(),
    };

    cache = {
        active: server.address,
        servers: [
            updated,
            ...data.servers.filter((item) => item.address !== server.address),
        ].slice(0, MAX_SERVERS),
    };

    write(cache);
}

/** Actualiza nombre/versión de un servidor guardado (sin cambiar el activo). */
export function updateSavedServerInfo(
    address: string,
    info: { name?: string; version?: string }
) {
    const data = getData();

    if (!data.servers.some((server) => server.address === address)) return;

    cache = {
        ...data,
        servers: data.servers.map((server) =>
            server.address === address
                ? { ...server, ...info }
                : server
        ),
    };

    write(cache);
}

export function removeSavedServer(address: string) {
    const data = getData();

    cache = {
        active: data.active === address ? null : data.active,
        servers: data.servers.filter((server) => server.address !== address),
    };

    write(cache);
}
