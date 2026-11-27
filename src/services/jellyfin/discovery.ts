import { RecommendedServerInfoScore } from '@jellyfin/sdk/lib/models/recommended-server-info';
import type { RecommendedServerInfo } from '@jellyfin/sdk/lib/models/recommended-server-info';
import { jellyfin } from './client';
import { DEFAULT_SERVER_URL, normalizeServerAddress } from './serverStore';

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
export async function findServer(input: string): Promise<FoundServer | null> {
    const candidates = await jellyfin.discovery.getRecommendedServerCandidates(
        input.trim(),
        RecommendedServerInfoScore.BAD
    );

    const reachable = candidates.filter((candidate) =>
        candidate.systemInfo &&
        candidate.score !== RecommendedServerInfoScore.BAD
    );
    const best = jellyfin.discovery.findBestServer(reachable);

    return best ? toFoundServer(best) : null;
}

/** Comprueba varias direcciones exactas; devuelve las que responden. */
export async function checkServers(addresses: string[]): Promise<FoundServer[]> {
    if (addresses.length === 0) return [];

    const results = await jellyfin.discovery.getRecommendedServers(
        addresses,
        RecommendedServerInfoScore.BAD
    );

    return results
        .map(toFoundServer)
        .filter((server): server is FoundServer => server !== null);
}

/**
 * Direcciones probables para sugerir sin escribir nada. Un navegador no
 * puede usar la detección por UDP de las apps nativas, así que se prueban:
 * la dirección de build (.env), el mismo equipo que sirve esta web y localhost.
 * Con la web en https no se prueban direcciones http (el navegador las bloquea).
 */
export function getSuggestedAddresses(): string[] {
    const isSecurePage = window.location.protocol === 'https:';
    const host = window.location.hostname;

    const candidates = [
        DEFAULT_SERVER_URL,
        isSecurePage ? `https://${host}:8920` : `http://${host}:8096`,
        isSecurePage ? undefined : 'http://localhost:8096',
    ];

    return [...new Set(
        candidates
            .filter((address): address is string => Boolean(address))
            .map((address) => normalizeServerAddress(address))
            .filter((address): address is string => address !== null)
            .filter((address) => !isSecurePage || address.startsWith('https:'))
    )];
}
