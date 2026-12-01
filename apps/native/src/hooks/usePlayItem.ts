import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { getPlayableId, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';

export interface PlayItemState {
    /** Tarjeta cuya reproducción se está resolviendo (serie → episodio). */
    resolvingKey: string | null;
    /** Aviso si no se pudo reproducir (se muestra en la pantalla). */
    notice: string | null;
    play: (item: PosterItem) => void;
}

/**
 * Pulsar una tarjeta: resolver qué reproducir (`resolvePlayTarget` de `core`,
 * como la web) y abrir el reproductor. Un 401 lo gestiona el interceptor
 * global (sesión caducada → login).
 */
export function usePlayItem(session: StoredSession | null): PlayItemState {
    const [resolvingKey, setResolvingKey] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const play = useCallback(
        (item: PosterItem) => {
            if (!session || resolvingKey) return;

            setResolvingKey(item.key);
            setNotice(null);

            getPlayableId(session, item)
                .then((itemId) => {
                    if (itemId) {
                        router.push({ pathname: '/watch/[id]', params: { id: itemId } });
                    } else {
                        setNotice(`"${item.title}" no tiene episodios para reproducir.`);
                    }
                })
                .catch(() => setNotice('No se pudo preparar la reproducción. Inténtalo de nuevo.'))
                .finally(() => setResolvingKey(null));
        },
        [session, resolvingKey]
    );

    return { resolvingKey, notice, play };
}
