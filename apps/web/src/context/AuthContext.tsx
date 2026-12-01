import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import {
    login as jellyfinLogin,
    endServerSession,
    validateSession,
    type JellyfinSession,
} from '@jellyfin-cinema/core/jellyfin/auth';
import { setUnauthorizedHandler } from '../services/jellyfin/client';
import { getActiveServerAddress } from '../services/jellyfin/serverStore';
import {
    clearServerSession,
    readServerSession,
    saveServerSession,
} from '../services/jellyfin/sessionStore';
import { classifyJellyfinError } from '@jellyfin-cinema/core/jellyfin/errors';

interface AuthContextValue {
    session: JellyfinSession | null;

    isAuthenticated: boolean;
    isLoading: boolean;

    /**
     * true si la última sesión terminó porque el servidor rechazó el token
     * (caducado, revocado o dispositivo eliminado). Lo muestra el Login.
     */
    sessionExpired: boolean;

    login: (
        username: string,
        password: string
    ) => Promise<void>;

    logout: () => void;
}

const AuthContext =
    createContext<AuthContextValue | undefined>(
        undefined
    );

/*
 * Sesión del servidor activo (V6.5: una por servidor). Cambiar de servidor
 * recarga la página (ServerSelect), así que basta con leerla al iniciar.
 */
function readStoredSession(): JellyfinSession | null {
    return readServerSession(getActiveServerAddress());
}

function storeSession(session: JellyfinSession) {
    const server = getActiveServerAddress();

    if (server) {
        saveServerSession(server, session);
    }
}

function clearStoredSession() {
    clearServerSession(getActiveServerAddress());
}

export function AuthProvider({
    children,
}: {
    children: ReactNode;
}) {

    const [session, setSession] =
        useState<JellyfinSession | null>(readStoredSession);

    const [isLoading, setIsLoading] =
        useState(false);

    const [sessionExpired, setSessionExpired] =
        useState(false);

    /**
     * El servidor rechazó el token: borrar la sesión local sin avisar al
     * servidor (el token ya no sirve). RequireAuthentication redirige a /login.
     */
    const sessionRef = useRef(session);

    useEffect(() => {
        sessionRef.current = session;
    }, [session]);

    const expireSession = useCallback((authorizationHeader?: string) => {
        const current = sessionRef.current;

        // Varias peticiones pueden fallar a la vez: solo la primera cuenta.
        if (!current) return;

        // Respuesta tardía de un token anterior (p. ej. tras volver a entrar).
        if (
            authorizationHeader &&
            !authorizationHeader.includes(current.accessToken)
        ) {
            return;
        }

        sessionRef.current = null;
        clearStoredSession();
        setSession(null);
        setSessionExpired(true);
    }, []);

    // Cualquier 401 de una petición del SDK (salvo el propio login) cierra la sesión.
    useEffect(() => setUnauthorizedHandler(expireSession), [expireSession]);

    // Al arrancar (o al cambiar de sesión), comprobar que el token sigue valiendo.
    // Si el servidor no responde se mantiene la sesión: no es un problema de sesión.
    const accessToken = session?.accessToken;

    useEffect(() => {
        if (!accessToken) return;

        validateSession(accessToken).catch((error) => {
            const kind = classifyJellyfinError(error);

            // El 401 ya lo gestiona el interceptor; aquí solo se registra lo demás.
            if (kind !== 'unauthorized') {
                console.warn('No se pudo validar la sesión:', kind);
            }
        });
    }, [accessToken]);

    const login = useCallback(async (
        username: string,
        password: string
    ) => {

        setIsLoading(true);

        try {

            const newSession =
                await jellyfinLogin(
                    username,
                    password
                );

            storeSession(newSession);

            sessionRef.current = newSession;
            setSessionExpired(false);
            setSession(newSession);

        } finally {

            setIsLoading(false);

        }
    }, []);

    // Lee la sesión del ref para ser estable (no cambia en cada render).
    const logout = useCallback(() => {
        const current = sessionRef.current;

        if (current) {
            // Sin esperar: la salida local no depende del servidor.
            endServerSession(current.accessToken)
                .catch((error) => {
                    console.warn('No se pudo cerrar la sesión en el servidor:', error);
                });
        }

        sessionRef.current = null;
        clearStoredSession();
        setSessionExpired(false);
        setSession(null);
    }, []);

    // Valor memorizado: los consumidores solo se vuelven a renderizar
    // cuando cambia algo de la sesión (hallazgo 3).
    const value = useMemo(() => ({
        session,
        isAuthenticated: session !== null,
        isLoading,
        sessionExpired,
        login,
        logout,
    }), [session, isLoading, sessionExpired, login, logout]);

    return (
        <AuthContext.Provider
            value={value}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {

    const context =
        useContext(AuthContext);

    if (!context) {
        throw new Error(
            'useAuth debe utilizarse dentro de AuthProvider'
        );
    }

    return context;
}
