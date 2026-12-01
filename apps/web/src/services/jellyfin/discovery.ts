import {
    checkServers as checkServersWith,
    findServer as findServerWith,
    type FoundServer,
} from '@jellyfin-cinema/core/jellyfin/discovery';
import { jellyfin } from './client';
import { DEFAULT_SERVER_URL, normalizeServerAddress } from './serverStore';

export type { FoundServer };

/**
 * Busca un servidor a partir de lo que escribe el usuario ("192.168.1.10",
 * "mi-servidor:8096", "https://jellyfin.ejemplo.com"…). Lógica compartida
 * con la app (`@jellyfin-cinema/core`), con la instancia del SDK de la web.
 */
export function findServer(input: string): Promise<FoundServer | null> {
    return findServerWith(jellyfin, input);
}

/** Comprueba varias direcciones exactas; devuelve las que responden. */
export function checkServers(addresses: string[]): Promise<FoundServer[]> {
    return checkServersWith(jellyfin, addresses);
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
