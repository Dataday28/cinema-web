import type { JellyfinSession } from '@jellyfin-cinema/core/jellyfin/auth';

/**
 * Sesión guardada por servidor (V6.5): cada servidor tiene sus propios
 * usuarios y tokens. Al volver a un servidor ya usado no hay que iniciar
 * sesión otra vez (mientras el token siga siendo válido, ver V6.2).
 */
const SESSIONS_KEY = 'jellyfin-sessions';
/** Formato anterior (un solo servidor fijo). */
const LEGACY_SESSION_KEY = 'jellyfin-session';

type SessionMap = Record<string, JellyfinSession>;

function isSession(value: unknown): value is JellyfinSession {
    const session = value as Partial<JellyfinSession> | null;

    return (
        typeof session?.accessToken === 'string' &&
        typeof session.userId === 'string'
    );
}

function readAll(): SessionMap {
    try {
        const raw = localStorage.getItem(SESSIONS_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : null;

        if (parsed && typeof parsed === 'object') {
            return Object.fromEntries(
                Object.entries(parsed).filter(([, value]) => isSession(value))
            ) as SessionMap;
        }
    } catch {
        // Datos corruptos: se ignoran.
    }

    return {};
}

function writeAll(sessions: SessionMap) {
    try {
        localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
    } catch {
        // Sin almacenamiento: la sesión dura solo esta visita.
    }
}

/** Mueve la sesión del formato anterior al servidor activo (una sola vez). */
function migrateLegacySession(serverAddress: string, sessions: SessionMap): SessionMap {
    try {
        const raw = localStorage.getItem(LEGACY_SESSION_KEY);

        if (!raw) return sessions;

        localStorage.removeItem(LEGACY_SESSION_KEY);

        const legacy: unknown = JSON.parse(raw);

        if (isSession(legacy) && !sessions[serverAddress]) {
            const migrated = { ...sessions, [serverAddress]: legacy };
            writeAll(migrated);
            return migrated;
        }
    } catch {
        // Ignorar: se pedirá iniciar sesión.
    }

    return sessions;
}

export function readServerSession(serverAddress: string | null): JellyfinSession | null {
    if (!serverAddress) return null;

    const sessions = migrateLegacySession(serverAddress, readAll());

    return sessions[serverAddress] ?? null;
}

export function saveServerSession(serverAddress: string, session: JellyfinSession) {
    writeAll({ ...readAll(), [serverAddress]: session });
}

export function clearServerSession(serverAddress: string | null) {
    if (!serverAddress) return;

    const sessions = readAll();
    delete sessions[serverAddress];
    writeAll(sessions);
}
