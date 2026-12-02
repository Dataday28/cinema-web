import Ionicons from '@expo/vector-icons/Ionicons';
import { checkServers, findServer, type FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import type { SavedServer } from '@jellyfin-cinema/core/jellyfin/servers';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandHeader } from '../components/BrandHeader';
import { Field } from '../components/Field';
import { FocusButton } from '../components/FocusButton';
import { getJellyfinSdk } from '../jellyfin/client';
import { getSavedServers, updateSavedServerInfo } from '../jellyfin/session';
import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    onSelect: (server: FoundServer) => void;
    /** Olvida el servidor guardado y su sesión. */
    onForget: (address: string) => void;
    /** Ya había un servidor abierto: "Volver" (y el botón atrás) regresan a él. */
    onBack?: () => void;
}

type ServerStatus = 'checking' | 'online' | 'offline';

/** En el emulador, el PC (donde suele estar Jellyfin) es 10.0.2.2. */
const DEV_SUGGESTION = __DEV__ ? 'http://10.0.2.2:8096' : '';

/**
 * Elegir servidor (V12.2, rediseño V12.6i), como `/servidor` en la web:
 * recientes con su estado y añadir uno escribiendo la dirección
 * ("192.168.1.50", "mi-pc:8096"…; el SDK prueba http/https y los puertos de Jellyfin).
 */
export function ServerScreen({ onSelect, onForget, onBack }: Props) {
    const [servers, setServers] = useState<SavedServer[]>(() => getSavedServers());
    const [status, setStatus] = useState<Record<string, ServerStatus>>({});
    const [address, setAddress] = useState(servers.length === 0 ? DEV_SUGGESTION : '');
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Comprobar qué servidores guardados responden (y actualizar nombre/versión).
    useEffect(() => {
        let cancelled = false;
        const addresses = getSavedServers().map((server) => server.address);

        if (addresses.length === 0) return;

        setStatus(Object.fromEntries(addresses.map((item) => [item, 'checking' as const])));

        checkServers(getJellyfinSdk(), addresses)
            .then((found) => {
                if (cancelled) return;

                const online = new Set(found.map((server) => server.address));

                for (const server of found) {
                    updateSavedServerInfo(server.address, { name: server.name, version: server.version });
                }

                setServers(getSavedServers());
                setStatus(
                    Object.fromEntries(addresses.map((item) => [item, online.has(item) ? 'online' : 'offline']))
                );
            })
            .catch(() => {
                if (!cancelled) {
                    setStatus(Object.fromEntries(addresses.map((item) => [item, 'offline' as const])));
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    // Botón atrás del móvil o del mando: como "Volver".
    useEffect(() => {
        if (!onBack) return;

        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            onBack();
            return true;
        });

        return () => subscription.remove();
    }, [onBack]);

    const handleConnect = async () => {
        if (!address.trim() || searching) return;

        setSearching(true);
        setError(null);

        try {
            const found = await findServer(getJellyfinSdk(), address);

            if (found) {
                onSelect(found);
                return;
            }

            setError('No se encontró un servidor de Jellyfin en esa dirección. Revisa la IP y el puerto (normalmente 8096).');
        } catch {
            setError('No se pudo comprobar la dirección. Revisa la conexión e inténtalo de nuevo.');
        }

        setSearching(false);
    };

    const handleForget = (server: SavedServer) => {
        const name = server.name ?? server.address;

        Alert.alert('Olvidar servidor', `¿Olvidar ${name}? Tendrás que volver a iniciar sesión para usarlo.`, [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Olvidar',
                style: 'destructive',
                onPress: () => {
                    onForget(server.address);
                    setServers(getSavedServers());
                },
            },
        ]);
    };

    return (
        // Con edge-to-edge Android no encoge la ventana al abrir el teclado: se deja hueco a mano.
        <KeyboardAvoidingView style={styles.screen} behavior="padding">
            <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                <View style={styles.content}>
                    <BrandHeader title="Jellyfin Cinema" subtitle="Elige tu servidor" />

                    {servers.length > 0 && (
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Tus servidores</Text>

                            {servers.map((server, index) => (
                                <ServerRow
                                    key={server.address}
                                    server={server}
                                    status={status[server.address]}
                                    preferFocus={index === 0}
                                    onSelect={() =>
                                        onSelect({ address: server.address, name: server.name, version: server.version })
                                    }
                                    onForget={() => handleForget(server)}
                                />
                            ))}
                        </View>
                    )}

                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Añadir servidor</Text>

                        <Field
                            value={address}
                            onChangeText={setAddress}
                            placeholder="http://192.168.1.50:8096"
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="url"
                            returnKeyType="go"
                            onSubmitEditing={() => void handleConnect()}
                            hasTVPreferredFocus={Platform.isTV && servers.length === 0}
                            accessibilityLabel="Dirección del servidor"
                        />

                        {error ? (
                            <Text style={styles.error}>{error}</Text>
                        ) : (
                            <Text style={styles.hint}>Dirección de Jellyfin en tu red, por ejemplo 192.168.1.50:8096.</Text>
                        )}

                        <FocusButton
                            label="Conectar"
                            variant="primary"
                            onPress={() => void handleConnect()}
                            disabled={!address.trim()}
                            loading={searching}
                            style={styles.connect}
                        />
                    </View>

                    {onBack && (
                        <Pressable
                            onPress={onBack}
                            accessibilityRole="button"
                            style={({ focused, pressed }) => [
                                styles.back,
                                ((SHOW_FOCUS && focused) || pressed) && styles.backFocused,
                            ]}
                        >
                            <Ionicons name="arrow-back" size={18} color="#d4d4d8" />
                            <Text style={styles.backText}>Volver</Text>
                        </Pressable>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

function ServerRow({
    server,
    status,
    preferFocus,
    onSelect,
    onForget,
}: {
    server: SavedServer;
    status: ServerStatus | undefined;
    preferFocus: boolean;
    onSelect: () => void;
    onForget: () => void;
}) {
    const name = server.name ?? server.address;
    const statusLabel = status === 'online' ? 'En línea' : status === 'offline' ? 'Sin conexión' : 'Comprobando…';

    return (
        <View style={styles.serverRow}>
            <Pressable
                onPress={onSelect}
                hasTVPreferredFocus={Platform.isTV && preferFocus}
                accessibilityRole="button"
                accessibilityLabel={`Conectar a ${name}, ${statusLabel}`}
                style={({ focused, pressed }) => [
                    styles.server,
                    ((SHOW_FOCUS && focused) || pressed) && styles.serverFocused,
                ]}
            >
                <LinearGradient
                    colors={['rgba(217,70,239,0.7)', 'rgba(59,130,246,0.7)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.serverIcon}
                >
                    <Ionicons name="server-outline" size={20} color="#fff" />
                </LinearGradient>

                <View style={styles.serverInfo}>
                    <Text style={styles.serverName} numberOfLines={1}>
                        {name}
                    </Text>
                    {server.name && (
                        <Text style={styles.serverMeta} numberOfLines={1}>
                            {server.address}
                        </Text>
                    )}
                    <View style={styles.statusRow}>
                        <View
                            style={[
                                styles.dot,
                                status === 'online' && styles.dotOnline,
                                status === 'offline' && styles.dotOffline,
                            ]}
                        />
                        <Text style={styles.serverMeta} numberOfLines={1}>
                            {statusLabel}
                            {server.version ? ` · Jellyfin ${server.version}` : ''}
                        </Text>
                    </View>
                </View>

                <Ionicons name="chevron-forward" size={20} color="#71717a" />
            </Pressable>

            <Pressable
                onPress={onForget}
                accessibilityRole="button"
                accessibilityLabel={`Olvidar ${name}`}
                style={({ focused, pressed }) => [
                    styles.forget,
                    ((SHOW_FOCUS && focused) || pressed) && styles.forgetFocused,
                ]}
            >
                <Ionicons name="trash-outline" size={20} color="#a1a1aa" />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#000',
    },
    container: {
        flexGrow: 1,
        backgroundColor: '#000',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    content: {
        width: '100%',
        maxWidth: 560,
        gap: 32,
    },
    section: {
        gap: 10,
    },
    sectionTitle: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
        fontWeight: '700',
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    hint: {
        color: '#71717a',
        fontSize: tvFont(12),
    },
    error: {
        color: '#f87171',
        fontSize: tvFont(13),
    },
    connect: {
        marginTop: 6,
    },
    serverRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    server: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    serverFocused: {
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    serverIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    serverInfo: {
        flex: 1,
        gap: 2,
    },
    serverName: {
        color: '#fff',
        fontSize: tvFont(15),
        fontWeight: '600',
    },
    serverMeta: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
        flexShrink: 1,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#71717a',
    },
    dotOnline: {
        backgroundColor: '#4ade80',
    },
    dotOffline: {
        backgroundColor: '#f87171',
    },
    forget: {
        width: 48,
        height: 48,
        borderRadius: 24,
        borderWidth: 2,
        borderColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
    },
    forgetFocused: {
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    back: {
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    backFocused: {
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    backText: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
});
