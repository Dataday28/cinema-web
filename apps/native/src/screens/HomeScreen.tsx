import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FocusButton } from '../components/FocusButton';
import { HeroBanner } from '../components/HeroBanner';
import { PosterRow } from '../components/PosterRow';
import { ScreenStatus } from '../components/ScreenStatus';
import { usePlayItem } from '../hooks/usePlayItem';
import { classifyError } from '../jellyfin/client';
import { getHomeRows, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { tvFont } from '../theme/tv';

interface Props {
    session: StoredSession;
    onLogout: () => void;
    onChangeServer: () => void;
    /** Aumenta al recuperarse la conexión: si Inicio quedó en error, recarga solo. */
    reconnectCount: number;
    /** Aumenta al volver a la pantalla (p. ej. desde el reproductor): recarga el progreso. */
    refreshKey: number;
}

interface HomeData {
    hero: PosterItem | null;
    continueWatching: PosterItem[];
    recentlyAdded: PosterItem[];
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: HomeData };

export function HomeScreen({ session, onLogout, onChangeServer, reconnectCount, refreshKey }: Props) {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const { resolvingKey, notice, play } = usePlayItem(session);

    const load = useCallback(async () => {
        try {
            const data = await getHomeRows(session);

            // Al recargar (volver del reproductor) se conserva el mismo destacado.
            setState((previous) => ({
                status: 'ready',
                data: { ...data, hero: previous.status === 'ready' && previous.data.hero ? previous.data.hero : data.hero },
            }));
        } catch (error) {
            // Un 401 lo gestiona el interceptor global (sesión caducada → login).
            setState({
                status: 'error',
                message:
                    classifyError(error) === 'network'
                        ? 'No se pudo conectar con el servidor.'
                        : 'No se pudo cargar la biblioteca.',
            });
        }
    }, [session]);

    // También al volver a la pantalla (refreshKey): las filas se sustituyen sin
    // pasar por "cargando" para no perder la posición ni el foco.
    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    // Volvió la conexión: recargar solo si Inicio se quedó con error (como la web, V6.3).
    const reloadIfFailed = useEffectEvent(() => {
        if (state.status === 'error') void load();
    });

    useEffect(() => {
        if (reconnectCount > 0) reloadIfFailed();
    }, [reconnectCount]);

    const retry = () => {
        setState({ status: 'loading' });
        void load();
    };

    // "Continuar viendo" reproduce directamente (como la web, V3.3); el resto abre los detalles.
    const rows =
        state.status === 'ready'
            ? [
                  { key: 'continue', title: 'Continuar viendo', items: state.data.continueWatching, onPress: play },
                  {
                      key: 'recent',
                      title: 'Añadidas recientemente',
                      items: state.data.recentlyAdded,
                      onPress: (item: PosterItem) => openDetails(item.media.id),
                  },
              ].filter((row) => row.items.length > 0)
            : [];
    const hero = state.status === 'ready' ? state.data.hero : null;

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.header}>
                <View>
                    <Text style={styles.title}>Jellyfin Cinema</Text>
                    <Text style={styles.user}>{session.username}</Text>
                </View>

                <View style={styles.headerActions}>
                    <FocusButton label="Cambiar servidor" onPress={onChangeServer} />
                    <FocusButton label="Cerrar sesión" onPress={onLogout} />
                </View>
            </View>

            {notice && <Text style={styles.notice}>{notice}</Text>}

            {state.status === 'loading' && <ScreenStatus status="loading" />}
            {state.status === 'error' && <ScreenStatus status="error" message={state.message} onRetry={retry} />}
            {state.status === 'ready' && rows.length === 0 && (
                <ScreenStatus status="empty" title="No hay contenido en la biblioteca." />
            )}

            {hero && (
                <HeroBanner
                    item={hero.media}
                    onPlay={() => play(hero)}
                    onDetails={() => openDetails(hero.media.id)}
                    loading={resolvingKey === hero.key}
                />
            )}

            {rows.map((row, rowIndex) => (
                <PosterRow
                    key={row.key}
                    title={row.title}
                    items={row.items}
                    onPress={row.onPress}
                    resolvingKey={resolvingKey}
                    preferFirstFocus={!hero && rowIndex === 0}
                />
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    content: {
        paddingVertical: 24,
        gap: 24,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        marginTop: 12,
    },
    title: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '700',
    },
    user: {
        color: '#a1a1aa',
        fontSize: tvFont(14),
    },
    headerActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: 8,
        flexShrink: 1,
    },
    notice: {
        color: '#fca5a5',
        fontSize: tvFont(14),
        paddingHorizontal: 24,
    },
});
