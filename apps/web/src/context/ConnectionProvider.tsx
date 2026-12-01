import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { ConnectionBanner } from '../components/feedback/ConnectionBanner';
import { useToast } from '../hooks/useToast';
import { setNetworkErrorHandler } from '../services/jellyfin/client';
import { pingServer, type ServerInfo } from '@jellyfin-cinema/core/jellyfin/system';
import { getActiveServerAddress } from '../services/jellyfin/serverStore';
import { useLocation } from 'react-router-dom';
import {
    ConnectionContext,
    type ConnectionStatus,
} from './connectionContext';

/** Con conexión: comprobación de fondo poco frecuente. */
const ONLINE_CHECK_MS = 60_000;
/** Sin conexión: reintentos más seguidos para recuperarse pronto. */
const OFFLINE_CHECK_MS = 10_000;
/** Evita una ráfaga de pings si fallan muchas peticiones a la vez. */
const MIN_TRIGGERED_CHECK_GAP_MS = 5_000;

function isBrowserOnline() {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * Vigila la conexión con Jellyfin: ping periódico al endpoint público,
 * eventos online/offline del navegador, vuelta a la pestaña y fallos de red
 * de cualquier petición del SDK. Muestra un aviso mientras no hay conexión.
 */
export function ConnectionProvider({ children }: { children: ReactNode }) {
    const { showToast } = useToast();
    const isServerPage = useLocation().pathname === '/servidor';

    const [status, setStatus] = useState<ConnectionStatus>(
        isBrowserOnline() ? 'online' : 'browser-offline'
    );
    const [isChecking, setIsChecking] = useState(false);
    const [reconnectCount, setReconnectCount] = useState(0);
    const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);

    const statusRef = useRef(status);
    const checkingRef = useRef(false);
    const lastCheckRef = useRef(0);

    const applyStatus = useCallback((next: ConnectionStatus) => {
        const previous = statusRef.current;

        if (previous === next) return;

        statusRef.current = next;
        setStatus(next);

        if (next === 'online') {
            setReconnectCount((count) => count + 1);
            showToast({
                variant: 'success',
                message: 'Conexión con el servidor restablecida.',
            });
        }
    }, [showToast]);

    const check = useCallback(async () => {
        // Sin servidor elegido (página /servidor) no hay nada que vigilar.
        if (checkingRef.current || !getActiveServerAddress()) return;

        if (!isBrowserOnline()) {
            applyStatus('browser-offline');
            return;
        }

        checkingRef.current = true;
        lastCheckRef.current = Date.now();
        setIsChecking(true);

        try {
            const info = await pingServer();

            setServerInfo((current) =>
                current?.name === info.name && current?.version === info.version
                    ? current
                    : info
            );
            applyStatus('online');
        } catch {
            applyStatus('server-unreachable');
        } finally {
            checkingRef.current = false;
            setIsChecking(false);
        }
    }, [applyStatus]);

    // Comprobación periódica (más frecuente sin conexión). Sin comprobaciones
    // con la pestaña oculta: se comprueba al volver.
    useEffect(() => {
        const delay =
            status === 'online'
                ? ONLINE_CHECK_MS
                : OFFLINE_CHECK_MS;

        const timer = window.setTimeout(() => {
            if (document.visibilityState === 'visible') {
                void check();
            }
        }, delay);

        return () => window.clearTimeout(timer);
        // isChecking: tras cada comprobación se programa la siguiente.
    }, [status, isChecking, check]);

    // Primera comprobación al arrancar.
    useEffect(() => {
        const timer = window.setTimeout(() => void check(), 0);

        return () => window.clearTimeout(timer);
    }, [check]);

    useEffect(() => {
        const handleOnline = () => void check();
        const handleOffline = () => applyStatus('browser-offline');
        const handleVisibility = () => {
            if (
                document.visibilityState === 'visible' &&
                statusRef.current !== 'online'
            ) {
                void check();
            }
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [check, applyStatus]);

    // Una petición del SDK sin respuesta: confirmar con un ping.
    useEffect(() => setNetworkErrorHandler(() => {
        if (Date.now() - lastCheckRef.current < MIN_TRIGGERED_CHECK_GAP_MS) {
            return;
        }

        void check();
    }), [check]);

    const checkNow = useCallback(() => {
        void check();
    }, [check]);

    const value = useMemo(() => ({
        status,
        isChecking,
        reconnectCount,
        serverInfo,
        checkNow,
    }), [status, isChecking, reconnectCount, serverInfo, checkNow]);

    return (
        <ConnectionContext.Provider value={value}>
            {children}

            {/* En /servidor el propio usuario está eligiendo otro: sin aviso. */}
            {status !== 'online' && !isServerPage && (
                <ConnectionBanner
                    status={status}
                    isChecking={isChecking}
                    onRetry={checkNow}
                />
            )}
        </ConnectionContext.Provider>
    );
}
