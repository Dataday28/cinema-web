import { describe, expect, it } from 'vitest';
import { normalizeServerAddress } from './serverStore';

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
