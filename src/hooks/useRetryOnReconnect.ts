import { useEffect, useEffectEvent, useRef } from 'react';
import { useConnection } from './useConnection';

/**
 * Llama a `retry` cuando se recupera la conexión, si la página estaba en
 * error (`enabled`). Así no hace falta pulsar "Reintentar" tras un corte.
 */
export function useRetryOnReconnect(
    retry: () => void,
    enabled: boolean
) {
    const { reconnectCount } = useConnection();
    const handledRef = useRef(reconnectCount);

    const onReconnect = useEffectEvent(() => {
        if (enabled) {
            retry();
        }
    });

    useEffect(() => {
        if (reconnectCount === handledRef.current) return;

        handledRef.current = reconnectCount;
        onReconnect();
    }, [reconnectCount]);
}
