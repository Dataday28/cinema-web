import type { Jellyfin } from '@jellyfin/sdk';
import {
    RecommendedServerInfoScore,
    type RecommendedServerInfo,
} from '@jellyfin/sdk/lib/models/recommended-server-info';

import { normalizeServerAddress } from './servers';

/**
 * Búsqueda de servidores con el SDK. Recibe la instancia del SDK de cada app
 * (identifica al cliente y al dispositivo en las peticiones).
 */
export interface FoundServer {
    address: string;
    name?: string;
    version?: string;
}

function toFoundServer(info: RecommendedServerInfo): FoundServer | null {
    const address = normalizeServerAddress(info.address);

    // BAD: no responde, no es Jellyfin o versión no soportada.
    if (
        !address ||
        !info.systemInfo ||
        info.score === RecommendedServerInfoScore.BAD
    ) {
        return null;
    }

    return {
        address,
        name: info.systemInfo.ServerName ?? undefined,
        version: info.systemInfo.Version ?? undefined,
    };
}

/**
 * Busca un servidor a partir de lo que escribe el usuario ("192.168.1.10",
 * "mi-servidor:8096", "https://jellyfin.ejemplo.com"…). El SDK prueba
 * http/https y los puertos por defecto (8096/8920) y elige el mejor.
 */
export async function findServer(sdk: Jellyfin, input: string): Promise<FoundServer | null> {
    const candidates = await sdk.discovery.getRecommendedServerCandidates(
        input.trim(),
        RecommendedServerInfoScore.BAD
    );

    const reachable = candidates.filter((candidate) =>
        candidate.systemInfo &&
        candidate.score !== RecommendedServerInfoScore.BAD
    );
    const best = sdk.discovery.findBestServer(reachable);

    return best ? toFoundServer(best) : null;
}

/** Comprueba varias direcciones exactas; devuelve las que responden. */
export async function checkServers(sdk: Jellyfin, addresses: string[]): Promise<FoundServer[]> {
    if (addresses.length === 0) return [];

    const results = await sdk.discovery.getRecommendedServers(
        addresses,
        RecommendedServerInfoScore.BAD
    );

    return results
        .map(toFoundServer)
        .filter((server): server is FoundServer => server !== null);
}
