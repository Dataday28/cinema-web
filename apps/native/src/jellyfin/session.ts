import * as SecureStore from 'expo-secure-store';

/**
 * Sesión guardada en almacenamiento cifrado del sistema (Android Keystore).
 * Regla del proyecto: el token nunca va en almacenamiento sin cifrar ni se
 * registra en consola.
 */
export interface StoredSession {
    serverUrl: string;
    accessToken: string;
    userId: string;
    username: string;
}

const SESSION_KEY = 'jellyfin-session';
const DEVICE_ID_KEY = 'jellyfin-device-id';

export async function loadSession(): Promise<StoredSession | null> {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);

    if (!raw) return null;

    try {
        const parsed = JSON.parse(raw) as Partial<StoredSession>;

        if (parsed.serverUrl && parsed.accessToken && parsed.userId) {
            return {
                serverUrl: parsed.serverUrl,
                accessToken: parsed.accessToken,
                userId: parsed.userId,
                username: parsed.username ?? '',
            };
        }
    } catch {
        // Dato corrupto: se trata como sin sesión.
    }

    return null;
}

export async function saveSession(session: StoredSession): Promise<void> {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
    await SecureStore.deleteItemAsync(SESSION_KEY);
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
