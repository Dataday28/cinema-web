import { describe, expect, it } from 'vitest';

import { DOUBLE_TAP_MS, getTapZone, isDoubleTap } from './touchGestures';

describe('getTapZone', () => {
    it('divide el ancho en tercios', () => {
        expect(getTapZone(10, 300)).toBe('left');
        expect(getTapZone(150, 300)).toBe('center');
        expect(getTapZone(290, 300)).toBe('right');
    });

    it('sin ancho conocido devuelve el centro', () => {
        expect(getTapZone(50, 0)).toBe('center');
    });
});

describe('isDoubleTap', () => {
    it('es doble toque en el mismo tercio y a tiempo', () => {
        expect(
            isDoubleTap({ time: 1000, zone: 'left' }, { time: 1200, zone: 'left' })
        ).toBe(true);
    });

    it('no lo es sin toque previo, en otro tercio o fuera de tiempo', () => {
        expect(isDoubleTap(null, { time: 1000, zone: 'left' })).toBe(false);
        expect(
            isDoubleTap({ time: 1000, zone: 'left' }, { time: 1100, zone: 'right' })
        ).toBe(false);
        expect(
            isDoubleTap(
                { time: 1000, zone: 'right' },
                { time: 1000 + DOUBLE_TAP_MS, zone: 'right' }
            )
        ).toBe(false);
    });

    it('ignora marcas de tiempo hacia atrás', () => {
        expect(
            isDoubleTap({ time: 2000, zone: 'center' }, { time: 1900, zone: 'center' })
        ).toBe(false);
    });
});
