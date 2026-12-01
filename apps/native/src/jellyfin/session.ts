import {
    forgetServer,
    parseSavedServers,
    rememberServer,
    sortSavedServers,
    updateServerInfo,
    type SavedServer,
} from '@jellyfin-cinema/core/jellyfin/servers';
import * as SecureStore from 'expo-secure-store';

/**
 * Servidores recordados y una sesión por servidor (V12.2), como en la web.
 * Todo en almacenamiento cifrado del sistema (Android Keystore): las sesiones
 * llevan el token. Regla del proyecto: el token nunca va en almacenamiento sin
 * cifrar ni se registra en consola. La lógica de la lista es la de
 * `@jellyfin-cinema/core`.
 *
 * Se carga una vez al arrancar (`loadStore`); después las lecturas son
 * síncronas y las escrituras se guardan en segundo plano.
 */
export interface StoredSession {
    serverUrl: string;
    accessToken: string;
    userId: string;
    username: string;
}

type SessionData = Omit<StoredSession, 'serverUrl'>;

interface StoreData {
    active: string | null;
    servers: SavedServer[];
    sessions: Record<string, SessionData>;
}

const SERVERS_KEY = 'jellyfin-servers';
const SESSIONS_KEY = 'jellyfin-sessions';
/** Versión anterior (V12.0–V12.1): una sola sesión con su servidor. */
const LEGACY_SESSION_KEY = 'jellyfin-session';
const DEVICE_ID_KEY = 'jellyfin-device-id';

let data: StoreData = { active: null, servers: [], sessions: {} };

function parseJson(raw: string | null): unknown {
    if (!raw) return null;

    try {
        return JSON.parse(raw) as unknown;
    } catch {
        return null; // Dato corrupto: se trata como vacío.
    }
}

function parseSessions(value: unknown): Record<string, SessionData> {
    if (typeof value !== 'object' || value === null) return {};

    const sessions: Record<string, SessionData> = {};

    for (const [address, session] of Object.entries(value)) {
        const candidate = session as Partial<SessionData> | null;

        if (candidate?.accessToken && candidate.userId) {
            sessions[address] = {
                accessToken: candidate.accessToken,
                userId: candidate.userId,
                username: candidate.username ?? '',
            };
        }
    }

    return sessions;
}

async function persistServers(): Promise<void> {
    try {
        await SecureStore.setItemAsync(
            SERVERS_KEY,
            JSON.stringify({ active: data.active, servers: data.servers })
        );
    } catch {
        // Sin almacenamiento: solo dura hasta cerrar la app.
    }
}

async function persistSessions(): Promise<void> {
    try {
        await SecureStore.setItemAsync(SESSIONS_KEY, JSON.stringify(data.sessions));
    } catch {
        // Sin almacenamiento: habrá que iniciar sesión de nuevo al abrir la app.
    }
}

/** Lee servidores y sesiones guardados. Llamar una vez al arrancar. */
export async function loadStore(): Promise<void> {
    const [serversRaw, sessionsRaw, legacyRaw] = await Promise.all([
        SecureStore.getItemAsync(SERVERS_KEY),
        SecureStore.getItemAsync(SESSIONS_KEY),
        SecureStore.getItemAsync(LEGACY_SESSION_KEY),
    ]);

    const stored = parseJson(serversRaw) as { active?: unknown; servers?: unknown } | null;

    data = {
        active: typeof stored?.active === 'string' ? stored.active : null,
        servers: parseSavedServers(stored?.servers),
        sessions: parseSessions(parseJson(sessionsRaw)),
    };

    // Migración: quien ya había iniciado sesión sigue dentro sin volver a escribir nada.
    const legacy = parseJson(legacyRaw) as Partial<StoredSession> | null;

    if (legacy?.serverUrl && legacy.accessToken && legacy.userId) {
        data = {
            active: data.active ?? legacy.serverUrl,
            servers: rememberServer(data.servers, { address: legacy.serverUrl }, Date.now()),
            sessions: {
                ...data.sessions,
                [legacy.serverUrl]: {
                    accessToken: legacy.accessToken,
                    userId: legacy.userId,
                    username: legacy.username ?? '',
                },
            },
        };

        await Promise.all([persistServers(), persistSessions()]);
        await SecureStore.deleteItemAsync(LEGACY_SESSION_KEY);
    } else if (legacyRaw) {
        await SecureStore.deleteItemAsync(LEGACY_SESSION_KEY);
    }
}

export function getActiveServer(): SavedServer | null {
    return data.servers.find((server) => server.address === data.active) ?? null;
}

/** Recientes, el más reciente primero. */
export function getSavedServers(): SavedServer[] {
    return sortSavedServers(data.servers);
}

/** Guarda el servidor como activo y lo pone primero en recientes. */
export function selectServer(server: Omit<SavedServer, 'lastUsed'>): SavedServer {
    data = {
        ...data,
        active: server.address,
        servers: rememberServer(data.servers, server, Date.now()),
    };

    void persistServers();

    return getActiveServer() ?? { ...server, lastUsed: Date.now() };
}

/** Nombre/versión obtenidos al comprobar el servidor (sin cambiar el activo). */
export function updateSavedServerInfo(address: string, info: { name?: string; version?: string }): void {
    const servers = updateServerInfo(data.servers, address, info);

    if (servers === data.servers) return;

    data = { ...data, servers };
    void persistServers();
}

/** Olvida el servidor y su sesión. */
export function forgetSavedServer(address: string): void {
    const { [address]: _removed, ...sessions } = data.sessions;

    data = {
        active: data.active === address ? null : data.active,
        servers: forgetServer(data.servers, address),
        sessions,
    };

    void persistServers();
    void persistSessions();
}

export function getServerSession(address: string): StoredSession | null {
    const session = data.sessions[address];

    return session ? { serverUrl: address, ...session } : null;
}

export function saveServerSession(session: StoredSession): void {
    const { serverUrl, ...rest } = session;

    data = { ...data, sessions: { ...data.sessions, [serverUrl]: rest } };
    void persistSessions();
}

export function clearServerSession(address: string): void {
    if (!data.sessions[address]) return;

    const { [address]: _removed, ...sessions } = data.sessions;

    data = { ...data, sessions };
    void persistSessions();
}

/** Id de dispositivo estable para Jellyfin (identifica la app en el panel de sesiones). */
export async function getDeviceId(): Promise<string> {
    const saved = await SecureStore.getItemAsync(DEVICE_ID_KEY);

    if (saved) return saved;

    // UUID v4. No es un secreto: solo debe ser único y estable.
    const id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
        const random = (Math.random() * 16) | 0;
        const value = char === 'x' ? random : (random & 0x3) | 0x8;

        return value.toString(16);
    });

    await SecureStore.setItemAsync(DEVICE_ID_KEY, id);

    return id;
}
