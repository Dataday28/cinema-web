import { checkServers, findServer, type FoundServer } from '@jellyfin-cinema/core/jellyfin/discovery';
import type { SavedServer } from '@jellyfin-cinema/core/jellyfin/servers';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Field } from '../components/Field';
import { FocusButton } from '../components/FocusButton';
import { getJellyfinSdk } from '../jellyfin/client';
import { forgetSavedServer, getSavedServers, updateSavedServerInfo } from '../jellyfin/session';
import { tvFont } from '../theme/tv';

interface Props {
    onSelect: (server: FoundServer) => void;
}

type ServerStatus = 'checking' | 'online' | 'offline';

/** En el emulador, el PC (donde suele estar Jellyfin) es 10.0.2.2. */
const DEV_SUGGESTION = __DEV__ ? 'http://10.0.2.2:8096' : '';

/**
 * Elegir servidor (V12.2), como `/servidor` en la web: recientes con su
 * estado y añadir uno escribiendo la dirección ("192.168.1.50", "mi-pc:8096"…;
 * el SDK prueba http/https y los puertos de Jellyfin).
 */
export function ServerScreen({ onSelect }: Props) {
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
        forgetSavedServer(server.address);
        setServers(getSavedServers());
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <View style={styles.content}>
                <Text style={styles.title}>Jellyfin Cinema</Text>
                <Text style={styles.subtitle}>Elige tu servidor</Text>

                {servers.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Tus servidores</Text>

                        {servers.map((server, index) => {
                            const state = status[server.address];

                            return (
                                <View key={server.address} style={styles.serverRow}>
                                    <FocusButton
                                        label={server.name ?? server.address}
                                        onPress={() =>
                                            onSelect({ address: server.address, name: server.name, version: server.version })
                                        }
                                        hasTVPreferredFocus={Platform.isTV && index === 0}
                                        style={styles.serverButton}
                                        accessibilityLabel={`Conectar a ${server.name ?? server.address}`}
                                    >
                                        <View style={styles.serverInfo}>
                                            <Text style={styles.serverName} numberOfLines={1}>
                                                {server.name ?? server.address}
                                            </Text>
                                            <Text style={styles.serverMeta} numberOfLines={1}>
                                                {server.address}
                                                {server.version ? ` · Jellyfin ${server.version}` : ''}
                                            </Text>
                                        </View>
                                        <Text
                                            style={[
                                                styles.badge,
                                                state === 'online' && styles.badgeOnline,
                                                state === 'offline' && styles.badgeOffline,
                                            ]}
                                        >
                                            {state === 'online' ? 'En línea' : state === 'offline' ? 'Sin conexión' : 'Comprobando…'}
                                        </Text>
                                    </FocusButton>

                                    <FocusButton
                                        label="Olvidar"
                                        onPress={() => handleForget(server)}
                                        accessibilityLabel={`Olvidar ${server.name ?? server.address}`}
                                    />
                                </View>
                            );
                        })}
                    </View>
                )}

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Añadir servidor</Text>
                    <Text style={styles.hint}>
                        Dirección de Jellyfin en tu red, por ejemplo 192.168.1.50:8096.
                    </Text>

                    <Field
                        value={address}
                        onChangeText={setAddress}
                        placeholder="http://192.168.1.50:8096"
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="url"
                        onSubmitEditing={() => void handleConnect()}
                        hasTVPreferredFocus={Platform.isTV && servers.length === 0}
                    />

                    {error && <Text style={styles.error}>{error}</Text>}

                    <FocusButton
                        label="Conectar"
                        variant="primary"
                        onPress={() => void handleConnect()}
                        disabled={!address.trim()}
                        loading={searching}
                    />
                </View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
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
        gap: 24,
    },
    title: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '700',
        textAlign: 'center',
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: 15,
        textAlign: 'center',
        marginTop: -16,
    },
    section: {
        gap: 10,
    },
    sectionTitle: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
    },
    hint: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
    },
    serverRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    serverButton: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
    },
    serverInfo: {
        flex: 1,
    },
    serverName: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    serverMeta: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
    },
    badge: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
    },
    badgeOnline: {
        color: '#4ade80',
    },
    badgeOffline: {
        color: '#f87171',
    },
    error: {
        color: '#f87171',
        fontSize: tvFont(14),
    },
});
