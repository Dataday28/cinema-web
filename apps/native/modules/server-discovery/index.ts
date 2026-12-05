import { requireNativeModule } from 'expo';
import { Platform } from 'react-native';

/** Servidor que respondió en la red local (V12.7f5). */
export interface DiscoveredServer {
    id: string;
    /** Dirección que anuncia el servidor ("http://192.168.1.50:8096"). */
    address: string;
    name: string;
}

interface ServerDiscoveryNativeModule {
    discoverAsync(timeoutMs: number): Promise<DiscoveredServer[]>;
}

const ServerDiscovery =
    Platform.OS === 'android' ? requireNativeModule<ServerDiscoveryNativeModule>('ServerDiscovery') : null;

/**
 * Busca servidores de Jellyfin en la red local durante `timeoutMs` (como la app
 * oficial de Jellyfin, por difusión UDP). Solo Android; en otras plataformas,
 * lista vacía.
 */
export function discoverServers(timeoutMs = 2500): Promise<DiscoveredServer[]> {
    return ServerDiscovery ? ServerDiscovery.discoverAsync(timeoutMs) : Promise.resolve([]);
}
