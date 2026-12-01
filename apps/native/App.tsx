import { validateSession } from '@jellyfin-cinema/core/jellyfin/auth';
import type { FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ConnectionBanner } from './src/components/ConnectionBanner';
import { useConnection } from './src/hooks/useConnection';
import { initJellyfin, setActiveServer, setJellyfinErrorHandlers } from './src/jellyfin/client';
import { logout } from './src/jellyfin/library';
import {
    clearServerSession,
    getActiveServer,
    getDeviceId,
    getServerSession,
    loadStore,
    saveServerSession,
    selectServer,
    type StoredSession,
} from './src/jellyfin/session';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlayerScreen } from './src/screens/PlayerScreen';
import { ServerScreen } from './src/screens/ServerScreen';

type AppState =
    | { status: 'starting' }
    | { status: 'selectServer' }
    | { status: 'login'; server: FoundServer; notice?: string }
    | { status: 'signedIn'; session: StoredSession; playingId?: string };

/**
 * Flujo de la app (V12.2), como en la web: servidor → login → Inicio. Cada
 * servidor guarda su sesión: volver a uno ya usado no pide contraseña.
 */
export default function App() {
    const [state, setState] = useState<AppState>({ status: 'starting' });

    /** Entra en un servidor: con sesión guardada va a Inicio; si no, al login. */
    const openServer = useCallback((server: FoundServer, notice?: string) => {
        // Los servicios compartidos (`core`) usan el servidor activo.
        setActiveServer(server.address);

        const session = getServerSession(server.address);

        if (session) {
            // Comprobar el token guardado en segundo plano: si caducó, el
            // interceptor (401) lleva al login. Sin red se conserva la sesión.
            validateSession(session.accessToken).catch(() => {});
            setState({ status: 'signedIn', session });
        } else {
            setState({ status: 'login', server, notice });
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        void (async () => {
            initJellyfin(await getDeviceId());
            await loadStore();

            if (cancelled) return;

            const active = getActiveServer();

            if (active) {
                openServer(active);
            } else {
                setState({ status: 'selectServer' });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [openServer]);

    const handleSelectServer = useCallback(
        (server: FoundServer) => {
            openServer(selectServer(server));
        },
        [openServer]
    );

    const handleLoggedIn = useCallback((session: StoredSession) => {
        saveServerSession(session);
        setState({ status: 'signedIn', session });
    }, []);

    /** El servidor rechazó el token (401): borrar la sesión y volver al login del mismo servidor. */
    const handleSessionExpired = useCallback(() => {
        const server = getActiveServer();

        if (state.status === 'signedIn') clearServerSession(state.session.serverUrl);

        if (server) {
            openServer(server, 'Tu sesión ha caducado. Vuelve a iniciar sesión.');
        } else {
            setState({ status: 'selectServer' });
        }
    }, [state, openServer]);

    const handleLogout = useCallback(() => {
        if (state.status !== 'signedIn') return;

        logout(state.session).catch(() => {
            // Servidor caído: la sesión local se borra igual.
        });
        clearServerSession(state.session.serverUrl);

        const server = getActiveServer();

        if (server) {
            openServer(server);
        } else {
            setState({ status: 'selectServer' });
        }
    }, [state, openServer]);

    const handleChangeServer = useCallback(() => setState({ status: 'selectServer' }), []);

    // Conexión: en el login y en Inicio (el reproductor tiene sus propios errores).
    const connection = useConnection(
        state.status === 'login' || (state.status === 'signedIn' && !state.playingId)
    );

    const onUnauthorized = useEffectEvent((authorizationHeader?: string) => {
        if (state.status !== 'signedIn') return;

        // 401 tardío de un token anterior (otro servidor o sesión ya cerrada): se ignora.
        if (authorizationHeader && !authorizationHeader.includes(state.session.accessToken)) return;

        handleSessionExpired();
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

    return (
        <View style={styles.container}>
            {!connection.online && (
                <ConnectionBanner
                    checking={connection.checking}
                    onRetry={connection.checkNow}
                    onChangeServer={handleChangeServer}
                />
            )}

            {state.status === 'starting' && <ActivityIndicator size="large" color="#fff" style={styles.center} />}

            {state.status === 'selectServer' && <ServerScreen onSelect={handleSelectServer} />}

            {state.status === 'login' && (
                <LoginScreen
                    server={state.server}
                    notice={state.notice}
                    onLoggedIn={handleLoggedIn}
                    onChangeServer={handleChangeServer}
                />
            )}

            {state.status === 'signedIn' && !state.playingId && (
                <HomeScreen
                    session={state.session}
                    onLogout={handleLogout}
                    onSessionExpired={handleSessionExpired}
                    onPlay={(itemId) => setState({ ...state, playingId: itemId })}
                    onChangeServer={handleChangeServer}
                    reconnectCount={connection.reconnectCount}
                />
            )}

            {/* Al cerrar, Inicio se monta de nuevo y recarga el progreso. */}
            {state.status === 'signedIn' && state.playingId && (
                <PlayerScreen
                    session={state.session}
                    itemId={state.playingId}
                    onClose={() => setState({ status: 'signedIn', session: state.session })}
                />
            )}

            <StatusBar style="light" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    center: {
        flex: 1,
    },
});
