import { pingServer } from '@jellyfin-cinema/core/jellyfin/system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Con conexión se comprueba cada minuto; sin ella, cada 10 s (como en la web, V6.3). */
const ONLINE_INTERVAL_MS = 60_000;
const OFFLINE_INTERVAL_MS = 10_000;
/** Margen entre comprobaciones provocadas por errores de red de otras peticiones. */
const MIN_CHECK_GAP_MS = 5_000;

export interface ConnectionState {
    online: boolean;
    checking: boolean;
    /** Comprobar ahora (botón "Reintentar"). */
    checkNow: () => void;
    /** Aumenta cada vez que se recupera la conexión: las pantallas en error recargan. */
    reconnectCount: number;
    /** Avisar de que una petición no obtuvo respuesta (comprueba enseguida). */
    reportNetworkError: () => void;
}

/**
 * Estado de la conexión con el servidor activo (V12.2): ping periódico a
 * `/System/Info/Public` (`pingServer` de `core`), al volver la app a primer
 * plano y cuando otra petición falla por red. Sin `enabled` no comprueba
 * nada y se considera conectado.
 */
export function useConnection(enabled: boolean): ConnectionState {
    const [online, setOnline] = useState(true);
    const [checking, setChecking] = useState(false);
    const [reconnectCount, setReconnectCount] = useState(0);

    const onlineRef = useRef(true);
    const lastCheckRef = useRef(0);
    const inFlightRef = useRef(false);

    const check = useCallback(async () => {
        if (inFlightRef.current) return;

        inFlightRef.current = true;
        lastCheckRef.current = Date.now();
        setChecking(true);

        let ok: boolean;

        try {
            await pingServer();
            ok = true;
        } catch {
            ok = false;
        }

        inFlightRef.current = false;
        setChecking(false);

        if (ok && !onlineRef.current) {
            setReconnectCount((count) => count + 1);
        }

        onlineRef.current = ok;
        setOnline(ok);
    }, []);

    // Comprobación periódica (más frecuente sin conexión).
    useEffect(() => {
        if (!enabled) return;

        const timer = setInterval(() => void check(), online ? ONLINE_INTERVAL_MS : OFFLINE_INTERVAL_MS);

        return () => clearInterval(timer);
    }, [enabled, online, check]);

    // Al volver a primer plano (la TV o el móvil pudieron perder la red mientras tanto).
    useEffect(() => {
        if (!enabled) return;

        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') void check();
        });

        return () => subscription.remove();
    }, [enabled, check]);

    const reportNetworkError = useCallback(() => {
        if (enabled && Date.now() - lastCheckRef.current > MIN_CHECK_GAP_MS) {
            void check();
        }
    }, [enabled, check]);

    return {
        online: enabled ? online : true,
        checking,
        checkNow: () => void check(),
        reconnectCount,
        reportNetworkError,
    };
}
