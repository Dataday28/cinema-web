import { useLocalSearchParams } from 'expo-router';

import { useRequiredSession } from '../../context/AppSession';
import { useRefreshOnFocus } from '../../hooks/useRefreshOnFocus';
import { DetailsScreen } from '../../screens/DetailsScreen';

/** Detalles: `/details/<id de la película o serie>`. */
export default function DetailsRoute() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const session = useRequiredSession();
    // Al volver del reproductor se recarga el progreso y "Continuar T1:E3".
    const refreshKey = useRefreshOnFocus();

    if (!session || !id) return null;

    return <DetailsScreen mediaId={id} session={session} refreshKey={refreshKey} />;
}
