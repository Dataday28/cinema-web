import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import type {
    MediaDetailsData,
} from '@jellyfin-cinema/core/types/media';

import {
    useAuth,
} from '../context/AuthContext';

import {
    getMediaDetails,
} from '@jellyfin-cinema/core/jellyfin/details';

import { getJellyfinErrorMessage } from '@jellyfin-cinema/core/jellyfin/errors';

interface DetailsState {
    /** Elemento (+ reintento) al que pertenecen estos datos. */
    key: string;
    details: MediaDetailsData | null;
    errorMessage: string | null;
}

/**
 * Detalles completos de una película/serie. Asociados a `key` para no
 * mostrar ni un instante los del elemento anterior (sin setState síncrono
 * en el efecto).
 */
export function useMediaDetailsData(
    itemId?: string
) {

    const { session } =
        useAuth();

    const [state, setState] =
        useState<DetailsState | null>(null);

    const [retryToken, setRetryToken] =
        useState(0);

    const key = `${itemId ?? ''}|${retryToken}`;

    useEffect(() => {

        if (!session || !itemId) {
            return;
        }

        let cancelled = false;

        getMediaDetails(
            itemId,
            {
                accessToken:
                    session.accessToken,

                userId:
                    session.userId,
            }
        )
            .then((details) => {
                if (!cancelled) {
                    setState({ key, details, errorMessage: null });
                }
            })
            .catch((error) => {
                console.error(
                    'Error cargando detalles:',
                    error
                );

                if (!cancelled) {
                    setState({
                        key,
                        details: null,
                        errorMessage: getJellyfinErrorMessage(error),
                    });
                }
            });

        return () => {
            cancelled = true;
        };

    }, [key, itemId, session]);

    const retry = useCallback(() => {
        setRetryToken((token) => token + 1);
    }, []);

    const current =
        itemId && state?.key === key
            ? state
            : null;

    return {
        details: current?.details ?? null,
        isLoading: Boolean(itemId) && current === null,
        error: current?.errorMessage ?? null,
        retry,
    };
}
