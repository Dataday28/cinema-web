import { describe, expect, it } from 'vitest';
import {
    forgetServer,
    MAX_SAVED_SERVERS,
    normalizeServerAddress,
    parseSavedServers,
    rememberServer,
    sortSavedServers,
    updateServerInfo,
    type SavedServer,
} from './servers';

describe('normalizeServerAddress', () => {
    it('quita espacios y barras finales', () => {
        expect(normalizeServerAddress('  http://192.168.1.10:8096/  '))
            .toBe('http://192.168.1.10:8096');
        expect(normalizeServerAddress('https://jellyfin.ejemplo.com///'))
            .toBe('https://jellyfin.ejemplo.com');
    });

    it('conserva la ruta base (proxy inverso en subcarpeta)', () => {
        expect(normalizeServerAddress('https://ejemplo.com/jellyfin/'))
            .toBe('https://ejemplo.com/jellyfin');
    });

    it('elimina consulta y fragmento', () => {
        expect(normalizeServerAddress('http://servidor:8096/?a=1#x'))
            .toBe('http://servidor:8096');
    });

    it('normaliza mayúsculas del host', () => {
        expect(normalizeServerAddress('HTTP://MI-SERVIDOR:8096'))
            .toBe('http://mi-servidor:8096');
    });

    it('rechaza direcciones vacías, sin protocolo o con protocolos no web', () => {
        expect(normalizeServerAddress('')).toBeNull();
        expect(normalizeServerAddress('   ')).toBeNull();
        expect(normalizeServerAddress('192.168.1.10')).toBeNull();
        expect(normalizeServerAddress('ftp://servidor')).toBeNull();
        expect(normalizeServerAddress('javascript:alert(1)')).toBeNull();
    });
});

const server = (address: string, lastUsed: number, extra: Partial<SavedServer> = {}): SavedServer => ({
    address,
    lastUsed,
    ...extra,
});

describe('lista de servidores recientes', () => {
    it('rememberServer pone el servidor primero, con la fecha y conservando sus datos', () => {
        const list = [server('http://a', 1, { name: 'A', version: '10.10' }), server('http://b', 2)];

        const result = rememberServer(list, { address: 'http://a', version: '10.11' }, 99);

        expect(result.map((item) => item.address)).toEqual(['http://a', 'http://b']);
        expect(result[0]).toEqual({ address: 'http://a', name: 'A', version: '10.11', lastUsed: 99 });
        expect(list[0]?.version).toBe('10.10'); // no modifica la original
    });

    it(`rememberServer guarda como máximo ${MAX_SAVED_SERVERS}`, () => {
        const list = Array.from({ length: MAX_SAVED_SERVERS }, (_, i) => server(`http://s${i}`, i));

        const result = rememberServer(list, { address: 'http://nuevo' }, 100);

        expect(result).toHaveLength(MAX_SAVED_SERVERS);
        expect(result[0]?.address).toBe('http://nuevo');
        expect(result.some((item) => item.address === `http://s${MAX_SAVED_SERVERS - 1}`)).toBe(false);
    });

    it('sortSavedServers ordena del más reciente al más antiguo', () => {
        const sorted = sortSavedServers([server('http://a', 1), server('http://b', 3), server('http://c', 2)]);

        expect(sorted.map((item) => item.address)).toEqual(['http://b', 'http://c', 'http://a']);
    });

    it('updateServerInfo solo cambia servidores guardados', () => {
        const list = [server('http://a', 1)];

        expect(updateServerInfo(list, 'http://a', { name: 'Casa' })[0]?.name).toBe('Casa');
        expect(updateServerInfo(list, 'http://otro', { name: 'X' })).toBe(list);
    });

    it('forgetServer quita el servidor', () => {
        expect(forgetServer([server('http://a', 1), server('http://b', 2)], 'http://a'))
            .toEqual([server('http://b', 2)]);
    });

    it('parseSavedServers descarta datos corruptos', () => {
        expect(parseSavedServers(null)).toEqual([]);
        expect(parseSavedServers('x')).toEqual([]);
        expect(parseSavedServers([server('http://a', 1), { address: 3 }, { address: 'http://b' }, null]))
            .toEqual([server('http://a', 1)]);
    });
});
