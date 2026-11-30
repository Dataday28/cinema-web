import { describe, expect, it } from 'vitest';

import {
    getArrowDirection,
    getArrowOwner,
    pickSpatialCandidate,
    type SpatialRect,
} from './spatialNavigation';

function box(left: number, top: number, width: number, height: number): SpatialRect {
    return { left, top, right: left + width, bottom: top + height };
}

describe('getArrowDirection', () => {
    it('traduce las flechas y descarta el resto', () => {
        expect(getArrowDirection('ArrowUp')).toBe('up');
        expect(getArrowDirection('ArrowRight')).toBe('right');
        expect(getArrowDirection('Enter')).toBeNull();
    });
});

describe('pickSpatialCandidate', () => {
    const current = box(100, 100, 100, 50);

    it('elige el más cercano en la dirección', () => {
        const result = pickSpatialCandidate(
            current,
            [
                { item: 'lejos', rect: box(100, 400, 100, 50) },
                { item: 'cerca', rect: box(100, 200, 100, 50) },
                { item: 'arriba', rect: box(100, 0, 100, 50) },
            ],
            'down'
        );

        expect(result).toBe('cerca');
    });

    it('prefiere lo alineado aunque esté algo más lejos', () => {
        const result = pickSpatialCandidate(
            current,
            [
                { item: 'desviado', rect: box(600, 180, 100, 50) },
                { item: 'alineado', rect: box(120, 260, 100, 50) },
            ],
            'down'
        );

        expect(result).toBe('alineado');
    });

    it('no toma un botón algo más alto de la misma fila como "abajo"', () => {
        const result = pickSpatialCandidate(
            current,
            [{ item: 'vecino', rect: box(220, 96, 100, 60) }],
            'down'
        );

        expect(result).toBeNull();
    });

    it('acepta una fila siguiente que se solapa con una tarjeta ampliada', () => {
        const scaled = box(95, 95, 110, 110);
        const result = pickSpatialCandidate(
            scaled,
            [{ item: 'siguiente', rect: box(100, 200, 100, 100) }],
            'down'
        );

        expect(result).toBe('siguiente');
    });

    it('izquierda y derecha dentro de una fila', () => {
        const candidates = [
            { item: 'izquierda', rect: box(0, 100, 80, 50) },
            { item: 'derecha', rect: box(220, 110, 80, 50) },
        ];

        expect(pickSpatialCandidate(current, candidates, 'left')).toBe('izquierda');
        expect(pickSpatialCandidate(current, candidates, 'right')).toBe('derecha');
    });

    it('devuelve null si no hay nada en esa dirección', () => {
        expect(
            pickSpatialCandidate(current, [{ item: 'abajo', rect: box(100, 300, 100, 50) }], 'up')
        ).toBeNull();
    });
});

describe('getArrowOwner', () => {
    it('en campos de texto solo arriba/abajo navegan', () => {
        const input = { tagName: 'INPUT', type: 'search' };

        expect(getArrowOwner(input, 'left')).toBe('native');
        expect(getArrowOwner(input, 'down')).toBe('spatial');
    });

    it('las opciones (radio) cambian con izquierda/derecha', () => {
        const radio = { tagName: 'INPUT', type: 'radio' };

        expect(getArrowOwner(radio, 'right')).toBe('native');
        expect(getArrowOwner(radio, 'up')).toBe('spatial');
    });

    it('textarea y contenido editable conservan todas las flechas', () => {
        expect(getArrowOwner({ tagName: 'TEXTAREA' }, 'down')).toBe('native');
        expect(getArrowOwner({ tagName: 'DIV', isContentEditable: true }, 'up')).toBe('native');
    });

    it('botones, enlaces, select y casillas son de la navegación', () => {
        expect(getArrowOwner({ tagName: 'BUTTON' }, 'left')).toBe('spatial');
        expect(getArrowOwner({ tagName: 'SELECT' }, 'down')).toBe('spatial');
        expect(getArrowOwner({ tagName: 'INPUT', type: 'checkbox' }, 'right')).toBe('spatial');
    });
});
