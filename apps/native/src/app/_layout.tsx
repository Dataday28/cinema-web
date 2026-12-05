import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { ConnectionBanner } from '../components/ConnectionBanner';
import { AppSessionProvider, useAppSession } from '../context/AppSession';
import { ScreensaverProvider } from '../context/Screensaver';
import { usePortraitApp } from '../hooks/useLandscapeLock';

/**
 * Layout raíz (Expo Router, V12.3). Flujo como en la web: servidor → login →
 * app. `Stack.Protected` solo deja ver cada grupo de pantallas cuando toca.
 */
export default function RootLayout() {
    const pathname = usePathname();

    // Móvil: menús y pantallas siempre en vertical (el reproductor pide horizontal).
    usePortraitApp();

    return (
        // El reproductor tiene sus propios errores: ahí no se comprueba la conexión.
        <AppSessionProvider connectionEnabled={!pathname.startsWith('/watch')}>
            <RootNavigator />
            <StatusBar style="light" />
        </AppSessionProvider>
    );
}

function RootNavigator() {
    const { ready, server, session, choosingServer, connection, changeServer } = useAppSession();

    if (!ready) {
        return <ActivityIndicator size="large" color="#fff" style={styles.loading} />;
    }

    const showServer = !server || choosingServer;
    const signedIn = !showServer && !!session;

    return (
        // TV: salvapantallas tras unos minutos sin tocar el mando (V12.7k).
        <ScreensaverProvider session={signedIn ? session : null}>
            <View style={styles.container}>
                {!connection.online && (
                    <ConnectionBanner
                        checking={connection.checking}
                        onRetry={connection.checkNow}
                        onChangeServer={changeServer}
                    />
                )}

                <Stack screenOptions={{ headerShown: false, contentStyle: styles.screen }}>
                    <Stack.Protected guard={showServer}>
                        <Stack.Screen name="server" />
                    </Stack.Protected>

                    <Stack.Protected guard={!showServer && !session}>
                        <Stack.Screen name="login" />
                    </Stack.Protected>

                    <Stack.Protected guard={signedIn}>
                        <Stack.Screen name="(tabs)" />
                        {/* TV: fundido al abrir y cerrar los detalles (V12.7e2). */}
                        <Stack.Screen name="details/[id]" options={{ animation: Platform.isTV ? 'fade' : 'default' }} />
                        <Stack.Screen name="watch/[id]" options={{ animation: 'fade' }} />
                    </Stack.Protected>
                </Stack>
            </View>
        </ScreensaverProvider>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    screen: {
        backgroundColor: '#000',
    },
    loading: {
        flex: 1,
        backgroundColor: '#000',
    },
});
