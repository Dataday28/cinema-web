import { describe, expect, it } from 'vitest';

import type { TrickplayInfo } from '../types/playback';
import { getTrickplayPosition, getTrickplayTileUrl, pickTrickplayInfo } from './trickplay';

const INFO: TrickplayInfo = {
    width: 320,
    height: 180,
    tileWidth: 10,
    tileHeight: 10,
    thumbnailCount: 250,
    interval: 10000,
};

describe('getTrickplayPosition', () => {
    it('sitúa el segundo en su tile, fila y columna', () => {
        // 1234 s → miniatura 123 → tile 1, casilla 23 → fila 2, columna 3.
        expect(getTrickplayPosition(1234, INFO)).toEqual({ thumbnailIndex: 123, tileIndex: 1, row: 2, column: 3 });
    });

    it('limita al principio y al final', () => {
        expect(getTrickplayPosition(-5, INFO).thumbnailIndex).toBe(0);
        expect(getTrickplayPosition(99999, INFO)).toEqual({ thumbnailIndex: 249, tileIndex: 2, row: 4, column: 9 });
    });
});

describe('pickTrickplayInfo', () => {
    const entry = (width: number) => ({
        Width: width,
        Height: Math.round((width * 9) / 16),
        TileWidth: 10,
        TileHeight: 10,
        ThumbnailCount: 100,
        Interval: 10000,
        Bandwidth: 5000,
    });

    it('prefiere 320 px de la fuente pedida', () => {
        const info = pickTrickplayInfo({ src: { '160': entry(160), '320': entry(320) } }, 'src');

        expect(info?.width).toBe(320);
        expect(info?.bandwidth).toBe(5000);
    });

    it('usa otra anchura si no hay 320', () => {
        expect(pickTrickplayInfo({ src: { '160': entry(160) } }, 'src')?.width).toBe(160);
    });

    it('nada si no hay datos de esa fuente o están incompletos', () => {
        expect(pickTrickplayInfo(undefined, 'src')).toBeUndefined();
        expect(pickTrickplayInfo({ other: { '320': entry(320) } }, 'src')).toBeUndefined();
        expect(pickTrickplayInfo({ src: { '320': { Width: 320 } } }, 'src')).toBeUndefined();
        expect(pickTrickplayInfo({ src: { '320': { ...entry(320), Interval: 0 } } }, 'src')).toBeUndefined();
    });
});

describe('getTrickplayTileUrl', () => {
    it('arma la URL sin token', () => {
        expect(getTrickplayTileUrl('http://srv:8096/', 'abc', 'src1', 320, 2)).toBe(
            'http://srv:8096/Videos/abc/Trickplay/320/2.jpg?mediaSourceId=src1'
        );
    });
});
