import Ionicons from '@expo/vector-icons/Ionicons';
import { getFavorites } from '@jellyfin-cinema/core/jellyfin/library';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { FocusButton } from '../components/FocusButton';

import { PosterGrid, useGridLayout } from '../components/PosterGrid';
import { ScreenStatus } from '../components/ScreenStatus';
import { GridSkeleton } from '../components/Skeleton';
import { classifyError } from '../jellyfin/client';
import { toPosterItem, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { tvFont } from '../theme/tv';

interface Props {
    session: StoredSession;
    /** Aumenta al volver a la pestaña: recargar (se pudo añadir o quitar algo). */
    refreshKey: number;
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; items: PosterItem[] };

/**
 * Mi lista = favoritos de Jellyfin (V12.3b), como en la web (V5.3).
 * Móvil (V12.6g): contador de títulos y estado vacío con icono y un botón
 * para ir a Películas.
 */
export function MyListScreen({ session, refreshKey }: Props) {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const grid = useGridLayout();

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
            {!Platform.isTV && state.status === 'ready' && state.items.length > 0 && (
                <Text style={styles.count}>
                    {state.items.length} {state.items.length === 1 ? 'título' : 'títulos'}
                </Text>
            )}
        </View>
    );

    let footer = null;

    if (state.status === 'loading') {
        // Móvil: esqueleto de la cuadrícula (V12.6d); la TV, como antes.
        footer = Platform.isTV ? (
            <ScreenStatus status="loading" />
        ) : (
            <GridSkeleton columns={grid.columns} cardWidth={grid.cardWidth} titles={false} />
        );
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
    } else if (state.items.length === 0 && !Platform.isTV) {
        footer = (
            <View style={styles.empty}>
                <Ionicons name="bookmark-outline" size={48} color="#52525b" />
                <Text style={styles.emptyTitle}>Tu lista está vacía</Text>
                <Text style={styles.emptyText}>
                    Toca "Mi lista" en cualquier película o serie para guardarla aquí y verla más tarde.
                </Text>
                <FocusButton label="Explorar películas" variant="primary" onPress={() => router.navigate('/movies')} />
            </View>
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
            onPress={(item) => openDetails(item.media.id)}
            header={header}
            footer={footer}
            showTitles={false}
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
    count: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
    },
    empty: {
        alignItems: 'center',
        gap: 12,
        marginTop: 64,
        paddingHorizontal: 16,
    },
    emptyTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    emptyText: {
        color: '#a1a1aa',
        fontSize: 15,
        textAlign: 'center',
        marginBottom: 8,
    },
});
