import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';

import { FocusButton } from '../components/FocusButton';
import { PosterCard } from '../components/PosterCard';
import { classifyError } from '../jellyfin/client';
import { getHomeRows, getPlayableId, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';

interface Props {
    session: StoredSession;
    onLogout: () => void;
    /** El servidor rechazó el token (401): volver al login. */
    onSessionExpired: () => void;
    /** Id del elemento a reproducir (película o episodio ya resuelto). */
    onPlay: (itemId: string) => void;
    onChangeServer: () => void;
    /** Aumenta al recuperarse la conexión: si Inicio quedó en error, recarga solo. */
    reconnectCount: number;
    /** Aumenta al volver a la pantalla (p. ej. desde el reproductor): recarga el progreso. */
    refreshKey?: number;
}

interface HomeData {
    continueWatching: PosterItem[];
    recentlyAdded: PosterItem[];
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: HomeData };

export function HomeScreen({
    session,
    onLogout,
    onSessionExpired,
    onPlay,
    onChangeServer,
    reconnectCount,
    refreshKey = 0,
}: Props) {
    const { width } = useWindowDimensions();
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    /** Tarjeta cuya reproducción se está resolviendo (serie → episodio). */
    const [resolvingKey, setResolvingKey] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    // Unas 3 tarjetas por pantalla en el móvil vertical y unas 7 en la TV.
    const cardWidth = Platform.isTV ? Math.round(width / 7.5) : Math.round(Math.min(width, 600) / 3.4);

    const load = useCallback(async () => {
        try {
            setState({ status: 'ready', data: await getHomeRows(session) });
        } catch (error) {
            const kind = classifyError(error);

            if (kind === 'unauthorized') {
                onSessionExpired();
                return;
            }

            setState({
                status: 'error',
                message:
                    kind === 'network'
                        ? 'No se pudo conectar con el servidor.'
                        : 'No se pudo cargar la biblioteca.',
            });
        }
    }, [session, onSessionExpired]);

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

    const handlePress = async (item: PosterItem) => {
        if (resolvingKey) return;

        setResolvingKey(item.key);
        setNotice(null);

        try {
            const itemId = await getPlayableId(session, item);

            if (itemId) {
                onPlay(itemId);
            } else {
                setNotice(`"${item.title}" no tiene episodios para reproducir.`);
            }
        } catch (error) {
            if (classifyError(error) === 'unauthorized') {
                onSessionExpired();
                return;
            }

            setNotice('No se pudo preparar la reproducción. Inténtalo de nuevo.');
        } finally {
            setResolvingKey(null);
        }
    };

    const rows =
        state.status === 'ready'
            ? [
                  { key: 'continue', title: 'Continuar viendo', items: state.data.continueWatching },
                  { key: 'recent', title: 'Añadidas recientemente', items: state.data.recentlyAdded },
              ].filter((row) => row.items.length > 0)
            : [];

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.content}>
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

                {state.status === 'loading' && <ActivityIndicator size="large" color="#fff" style={styles.status} />}

                {state.status === 'error' && (
                    <View style={styles.status}>
                        <Text style={styles.error}>{state.message}</Text>
                        <Pressable
                            onPress={retry}
                            hasTVPreferredFocus
                            style={({ focused, pressed }) => [
                                styles.headerButton,
                                (focused || pressed) && styles.headerButtonFocused,
                            ]}
                        >
                            <Text style={styles.headerButtonText}>Reintentar</Text>
                        </Pressable>
                    </View>
                )}

                {state.status === 'ready' && rows.length === 0 && (
                    <Text style={[styles.error, styles.status]}>No hay contenido en la biblioteca.</Text>
                )}

                {rows.map((row, rowIndex) => (
                    <View key={row.key} style={styles.row}>
                        <Text style={styles.rowTitle}>{row.title}</Text>
                        <FlatList
                            horizontal
                            data={row.items}
                            keyExtractor={(item) => item.key}
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.rowContent}
                            renderItem={({ item, index }) => (
                                <PosterCard
                                    item={item}
                                    width={cardWidth}
                                    loading={resolvingKey === item.key}
                                    onPress={(pressed) => void handlePress(pressed)}
                                    hasTVPreferredFocus={rowIndex === 0 && index === 0}
                                />
                            )}
                        />
                    </View>
                ))}
            </ScrollView>
        </View>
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
        fontSize: 14,
    },
    headerActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: 8,
        flexShrink: 1,
    },
    headerButton: {
        backgroundColor: '#27272a',
        borderColor: 'transparent',
        borderWidth: 3,
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    headerButtonFocused: {
        borderColor: '#fff',
    },
    headerButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    status: {
        alignItems: 'center',
        gap: 12,
        marginTop: 48,
        textAlign: 'center',
    },
    error: {
        color: '#d4d4d8',
        fontSize: 15,
    },
    notice: {
        color: '#fca5a5',
        fontSize: 14,
        paddingHorizontal: 24,
    },
    row: {
        gap: 10,
    },
    rowTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        paddingHorizontal: 24,
    },
    rowContent: {
        gap: 14,
        paddingHorizontal: 24,
        // Margen para que la tarjeta enfocada (escalada) no se recorte.
        paddingVertical: 8,
    },
});
