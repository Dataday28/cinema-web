import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { useAppSession, useRequiredSession } from '../../context/AppSession';
import { HomeScreen } from '../../screens/HomeScreen';

export default function HomeRoute() {
    const session = useRequiredSession();
    const { logout, expireSession, changeServer, connection } = useAppSession();

    // Al volver a Inicio (p. ej. desde el reproductor) se recarga el progreso.
    const [refreshKey, setRefreshKey] = useState(0);
    const firstFocus = useRef(true);

    useFocusEffect(
        useCallback(() => {
            if (firstFocus.current) {
                firstFocus.current = false;
                return;
            }

            setRefreshKey((key) => key + 1);
        }, [])
    );

    if (!session) return null;

    return (
        <HomeScreen
            session={session}
            onLogout={logout}
            onSessionExpired={expireSession}
            onPlay={(itemId) => router.push({ pathname: '/watch/[id]', params: { id: itemId } })}
            onChangeServer={changeServer}
            reconnectCount={connection.reconnectCount}
            refreshKey={refreshKey}
        />
    );
}
