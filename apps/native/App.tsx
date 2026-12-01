import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { initJellyfin, setActiveServer } from './src/jellyfin/client';
import { logout } from './src/jellyfin/library';
import { clearSession, getDeviceId, loadSession, saveSession, type StoredSession } from './src/jellyfin/session';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlayerScreen } from './src/screens/PlayerScreen';

type AppState =
    | { status: 'starting' }
    | { status: 'signedOut' }
    | { status: 'signedIn'; session: StoredSession; playingId?: string };

/** V12.0 prueba de concepto: login (token cifrado), Inicio con dos filas y reproductor. */
export default function App() {
    const [state, setState] = useState<AppState>({ status: 'starting' });

    useEffect(() => {
        let cancelled = false;

        void (async () => {
            initJellyfin(await getDeviceId());

            const session = await loadSession();

            // Los servicios compartidos usan el servidor activo (el login lo fija al entrar).
            if (session) setActiveServer(session.serverUrl);

            if (!cancelled) {
                setState(session ? { status: 'signedIn', session } : { status: 'signedOut' });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const handleLoggedIn = useCallback((session: StoredSession) => {
        void saveSession(session);
        setState({ status: 'signedIn', session });
    }, []);

    const handleSessionExpired = useCallback(() => {
        void clearSession();
        setState({ status: 'signedOut' });
    }, []);

    const handleLogout = useCallback(() => {
        if (state.status === 'signedIn') {
            logout(state.session).catch(() => {
                // Servidor caído: la sesión local se borra igual.
            });
        }

        handleSessionExpired();
    }, [state, handleSessionExpired]);

    return (
        <View style={styles.container}>
            {state.status === 'starting' && <ActivityIndicator size="large" color="#fff" style={styles.center} />}

            {state.status === 'signedOut' && <LoginScreen onLoggedIn={handleLoggedIn} />}

            {state.status === 'signedIn' && !state.playingId && (
                <HomeScreen
                    session={state.session}
                    onLogout={handleLogout}
                    onSessionExpired={handleSessionExpired}
                    onPlay={(itemId) => setState({ ...state, playingId: itemId })}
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
