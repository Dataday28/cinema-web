import { validateSession } from '@jellyfin-cinema/core/jellyfin/auth';
import type { FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useEffectEvent,
    useMemo,
    useState,
    type ReactNode,
} from 'react';

import { useConnection, type ConnectionState } from '../hooks/useConnection';
import { initJellyfin, setActiveServer, setJellyfinErrorHandlers } from '../jellyfin/client';
import {
    clearProfileToken,
    clearServerSession,
    forgetSavedServer,
    getActiveServer,
    getDeviceId,
    getServerSession,
    loadStore,
    saveServerSession,
    selectServer as rememberServer,
    type StoredSession,
} from '../jellyfin/session';

/**
 * Estado global de la app (V12.3): servidor activo, sesión, sesión caducada y
 * conexión. Lo que antes vivía en App.tsx; las rutas de Expo Router lo leen
 * con `useAppSession` y el layout raíz decide qué pantallas se pueden ver.
 */
interface AppSessionValue {
    /** Servidores y sesiones ya leídos del almacenamiento. */
    ready: boolean;
    server: FoundServer | null;
    session: StoredSession | null;
    /** El usuario pidió cambiar de servidor (se muestra la pantalla de servidor). */
    choosingServer: boolean;
    /** Aviso en el login (p. ej. sesión caducada). */
    loginNotice?: string;
    connection: ConnectionState;
    selectServer: (server: FoundServer) => void;
    completeLogin: (session: StoredSession) => void;
    logout: () => void;
    expireSession: () => void;
    changeServer: () => void;
    /** Salir de "Cambiar servidor" sin elegir otro (vuelve a Inicio o al login). */
    cancelChangeServer: () => void;
    /** Olvidar un servidor guardado y su sesión; si es el activo, se sale de él. */
    forgetServer: (address: string) => void;
}

const AppSessionContext = createContext<AppSessionValue | null>(null);

interface ProviderProps {
    /** Comprobar la conexión (no en el reproductor, que tiene sus propios errores). */
    connectionEnabled: boolean;
    children: ReactNode;
}

export function AppSessionProvider({ connectionEnabled, children }: ProviderProps) {
    const [ready, setReady] = useState(false);
    const [server, setServer] = useState<FoundServer | null>(null);
    const [session, setSession] = useState<StoredSession | null>(null);
    const [choosingServer, setChoosingServer] = useState(false);
    const [loginNotice, setLoginNotice] = useState<string | undefined>();

    /** Entra en un servidor: con sesión guardada va a Inicio; si no, al login. */
    const openServer = useCallback((next: FoundServer, notice?: string) => {
        // Los servicios compartidos (`core`) usan el servidor activo.
        setActiveServer(next.address);

        const saved = getServerSession(next.address);

        if (saved) {
            // Comprobar el token en segundo plano: si caducó, el interceptor
            // (401) llama a expireSession. Sin red se conserva la sesión.
            validateSession(saved.accessToken).catch(() => {});
        }

        setServer(next);
        setSession(saved);
        setChoosingServer(false);
        setLoginNotice(saved ? undefined : notice);
    }, []);

    useEffect(() => {
        let cancelled = false;

        void (async () => {
            initJellyfin(await getDeviceId());
            await loadStore();

            if (cancelled) return;

            const active = getActiveServer();

            if (active) openServer(active);
            setReady(true);
        })();

        return () => {
            cancelled = true;
        };
    }, [openServer]);

    const selectServer = useCallback((next: FoundServer) => openServer(rememberServer(next)), [openServer]);

    const completeLogin = useCallback((next: StoredSession) => {
        saveServerSession(next);
        setSession(next);
        setLoginNotice(undefined);
    }, []);

    const expireSession = useCallback(() => {
        if (session) {
            clearServerSession(session.serverUrl);
            // El perfil sigue en la lista, pero habrá que escribir la contraseña.
            clearProfileToken(session.serverUrl, session.userId);
        }

        setSession(null);
        setLoginNotice('Tu sesión ha caducado. Vuelve a iniciar sesión.');
    }, [session]);

    // Cerrar sesión (V12.7f5): vuelve a Inicio de sesión, donde queda el perfil
    // para volver a entrar sin contraseña. El token solo se invalida al quitar el perfil.
    const logout = useCallback(() => {
        if (!session) return;

        clearServerSession(session.serverUrl);
        setSession(null);
        setLoginNotice(undefined);
    }, [session]);

    const changeServer = useCallback(() => setChoosingServer(true), []);

    const cancelChangeServer = useCallback(() => setChoosingServer(false), []);

    const forgetServer = useCallback(
        (address: string) => {
            forgetSavedServer(address);

            if (server?.address === address) {
                setServer(null);
                setSession(null);
                setLoginNotice(undefined);
            }
        },
        [server]
    );

    const connection = useConnection(ready && !!server && !choosingServer && connectionEnabled);

    // 401 y errores de red de cualquier petición (interceptor de `core`).
    const onUnauthorized = useEffectEvent((authorizationHeader?: string) => {
        if (!session) return;

        // 401 tardío de un token anterior (otro servidor o sesión ya cerrada): se ignora.
        if (authorizationHeader && !authorizationHeader.includes(session.accessToken)) return;

        expireSession();
    });

    const onNetworkError = useEffectEvent(() => connection.reportNetworkError());

    useEffect(
        () =>
            setJellyfinErrorHandlers({
                onUnauthorized: (header) => onUnauthorized(header),
                onNetworkError: () => onNetworkError(),
            }),
        []
    );

    const value = useMemo<AppSessionValue>(
        () => ({
            ready,
            server,
            session,
            choosingServer,
            loginNotice,
            connection,
            selectServer,
            completeLogin,
            logout,
            expireSession,
            changeServer,
            cancelChangeServer,
            forgetServer,
        }),
        [ready, server, session, choosingServer, loginNotice, connection, selectServer, completeLogin, logout, expireSession, changeServer, cancelChangeServer, forgetServer]
    );

    return <AppSessionContext.Provider value={value}>{children}</AppSessionContext.Provider>;
}

export function useAppSession(): AppSessionValue {
    const value = useContext(AppSessionContext);

    if (!value) throw new Error('useAppSession debe usarse dentro de AppSessionProvider');

    return value;
}

/**
 * Sesión de las pantallas protegidas (el layout raíz solo las muestra con
 * sesión). Al cerrar sesión, la pantalla aún puede renderizarse una vez antes
 * de desaparecer: se devuelve la última sesión conocida en vez de fallar.
 */
export function useRequiredSession(): StoredSession | null {
    const { session } = useAppSession();
    const [last, setLast] = useState(session);

    // Ajuste durante el render (patrón "prop cambió", sin efecto).
    if (session && session !== last) setLast(session);

    return session ?? last;
}
