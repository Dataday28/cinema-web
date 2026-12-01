import { useCallback, useEffect, useState } from 'react';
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

import { PosterCard } from '../components/PosterCard';
import { classifyError } from '../jellyfin/client';
import { getContinueWatching, getMovies, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';

interface Props {
    session: StoredSession;
    onLogout: () => void;
    /** El servidor rechazó el token (401): volver al login. */
    onSessionExpired: () => void;
}

interface HomeData {
    continueWatching: PosterItem[];
    movies: PosterItem[];
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: HomeData };

export function HomeScreen({ session, onLogout, onSessionExpired }: Props) {
    const { width } = useWindowDimensions();
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [selected, setSelected] = useState<PosterItem | null>(null);

    // Unas 3 tarjetas por pantalla en el móvil vertical y unas 7 en la TV.
    const cardWidth = Platform.isTV ? Math.round(width / 7.5) : Math.round(Math.min(width, 600) / 3.4);

    const load = useCallback(async () => {
        try {
            const [continueWatching, movies] = await Promise.all([
                getContinueWatching(session),
                getMovies(session),
            ]);

            setState({ status: 'ready', data: { continueWatching, movies } });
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

    useEffect(() => {
        void load();
    }, [load]);

    const retry = () => {
        setState({ status: 'loading' });
        void load();
    };

    const rows =
        state.status === 'ready'
            ? [
                  { key: 'continue', title: 'Continuar viendo', items: state.data.continueWatching },
                  { key: 'movies', title: 'Películas añadidas recientemente', items: state.data.movies },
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

                    <Pressable
                        onPress={onLogout}
                        style={({ focused, pressed }) => [
                            styles.headerButton,
                            (focused || pressed) && styles.headerButtonFocused,
                        ]}
                    >
                        <Text style={styles.headerButtonText}>Cerrar sesión</Text>
                    </Pressable>
                </View>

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
                            keyExtractor={(item) => item.id}
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.rowContent}
                            renderItem={({ item, index }) => (
                                <PosterCard
                                    item={item}
                                    width={cardWidth}
                                    onPress={setSelected}
                                    hasTVPreferredFocus={rowIndex === 0 && index === 0}
                                />
                            )}
                        />
                    </View>
                ))}
            </ScrollView>

            {selected && (
                <View style={styles.selection} pointerEvents="none">
                    <Text style={styles.selectionText} numberOfLines={1}>
                        Seleccionado: {selected.title}
                        {selected.subtitle ? ` · ${selected.subtitle}` : ''} — la reproducción llega en el paso 3b
                    </Text>
                </View>
            )}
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
    selection: {
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 16,
        backgroundColor: 'rgba(39,39,42,0.95)',
        borderRadius: 10,
        padding: 12,
    },
    selectionText: {
        color: '#fff',
        fontSize: 14,
    },
});
