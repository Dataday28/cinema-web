import { useAppSession, useRequiredSession } from '../../context/AppSession';
import { useRefreshOnFocus } from '../../hooks/useRefreshOnFocus';
import { HomeScreen } from '../../screens/HomeScreen';

export default function HomeRoute() {
    const session = useRequiredSession();
    const { logout, changeServer, connection } = useAppSession();
    // Al volver a Inicio (p. ej. desde el reproductor) se recarga el progreso.
    const refreshKey = useRefreshOnFocus();

    if (!session) return null;

    return (
        <HomeScreen
            session={session}
            onLogout={logout}
            onChangeServer={changeServer}
            reconnectCount={connection.reconnectCount}
            refreshKey={refreshKey}
        />
    );
}
