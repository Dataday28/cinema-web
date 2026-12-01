/**
 * Servidores de Jellyfin guardados en este navegador (V6.5): el activo y los
 * usados recientemente, para no tener que escribir la dirección cada vez.
 * Solo datos públicos del servidor (dirección, nombre, versión): nada sensible.
 *
 * La lógica de la lista es compartida con la app (`@jellyfin-cinema/core`);
 * aquí solo se guarda en localStorage.
 */
import {
    forgetServer,
    normalizeServerAddress,
    parseSavedServers,
    rememberServer,
    sortSavedServers,
    updateServerInfo,
    type SavedServer,
} from '@jellyfin-cinema/core/jellyfin/servers';

export { normalizeServerAddress, type SavedServer };

interface ServerStoreData {
    active: string | null;
    servers: SavedServer[];
}

const STORAGE_KEY = 'jellyfin-servers';

/** Dirección de build (.env), si existe: sugerencia y migración. */
export const DEFAULT_SERVER_URL: string | undefined =
    normalizeServerAddress(import.meta.env.VITE_JELLYFIN_URL ?? '') ?? undefined;

function read(): ServerStoreData {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) as Partial<ServerStoreData> : null;

        if (parsed && Array.isArray(parsed.servers)) {
            return {
                active: typeof parsed.active === 'string' ? parsed.active : null,
                servers: parseSavedServers(parsed.servers),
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
    return sortSavedServers(getData().servers);
}

/** Guarda el servidor como activo y lo pone primero en recientes. */
export function saveActiveServer(server: Omit<SavedServer, 'lastUsed'>) {
    cache = {
        active: server.address,
        servers: rememberServer(getData().servers, server, Date.now()),
    };

    write(cache);
}

/** Actualiza nombre/versión de un servidor guardado (sin cambiar el activo). */
export function updateSavedServerInfo(
    address: string,
    info: { name?: string; version?: string }
) {
    const data = getData();
    const servers = updateServerInfo(data.servers, address, info);

    if (servers === data.servers) return;

    cache = { ...data, servers };

    write(cache);
}

export function removeSavedServer(address: string) {
    const data = getData();

    cache = {
        active: data.active === address ? null : data.active,
        servers: forgetServer(data.servers, address),
    };

    write(cache);
}
