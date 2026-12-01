import { router, useLocalSearchParams } from 'expo-router';

import { useRequiredSession } from '../../context/AppSession';
import { replacePlayer } from '../../navigation';
import { PlayerScreen } from '../../screens/PlayerScreen';

/** Reproductor: `/watch/<id del elemento>` (película o episodio ya resuelto). */
export default function WatchRoute() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const session = useRequiredSession();

    if (!session || !id) return null;

    return <PlayerScreen session={session} itemId={id} onClose={() => router.back()} onPlayNext={replacePlayer} />;
}
