import { getFavorites } from '@jellyfin-cinema/core/jellyfin/library';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PosterGrid } from '../components/PosterGrid';
import { ScreenStatus } from '../components/ScreenStatus';
import { usePlayItem } from '../hooks/usePlayItem';
import { classifyError } from '../jellyfin/client';
import { toPosterItem, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';

interface Props {
    session: StoredSession;
    /** Aumenta al volver a la pestaña: recargar (se pudo añadir o quitar algo). */
    refreshKey: number;
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; items: PosterItem[] };

/** Mi lista = favoritos de Jellyfin (V12.3b), como en la web (V5.3). */
export function MyListScreen({ session, refreshKey }: Props) {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const { resolvingKey, notice, play } = usePlayItem(session);

    useEffect(() => {
        let cancelled = false;

        getFavorites(session)
            .then((page) => {
                if (!cancelled) setState({ status: 'ready', items: page.items.map(toPosterItem) });
            })
            .catch((error: unknown) => {
                if (cancelled) return;

                setState({
                    status: 'error',
                    message:
                        classifyError(error) === 'network'
                            ? 'No se pudo conectar con el servidor.'
                            : 'No se pudo cargar Mi lista.',
                });
            });

        return () => {
            cancelled = true;
        };
    }, [session, refreshKey, attempt]);

    const header = (
        <View style={styles.header}>
            <Text style={styles.title}>Mi lista</Text>
            {notice && <Text style={styles.notice}>{notice}</Text>}
        </View>
    );

    let footer = null;

    if (state.status === 'loading') {
        footer = <ScreenStatus status="loading" />;
    } else if (state.status === 'error') {
        footer = (
            <ScreenStatus
                status="error"
                message={state.message}
                onRetry={() => {
                    setState({ status: 'loading' });
                    setAttempt((value) => value + 1);
                }}
            />
        );
    } else if (state.items.length === 0) {
        footer = (
            <ScreenStatus
                status="empty"
                title="Tu lista está vacía"
                description="Las películas y series que marques como favoritas en Jellyfin aparecerán aquí."
            />
        );
    }

    return (
        <PosterGrid
            items={state.status === 'ready' ? state.items : []}
            onPress={play}
            resolvingKey={resolvingKey}
            header={header}
            footer={footer}
        />
    );
}

const styles = StyleSheet.create({
    header: {
        gap: 12,
        marginTop: 12,
        marginBottom: 4,
    },
    title: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '700',
    },
    notice: {
        color: '#fca5a5',
        fontSize: 14,
    },
});
