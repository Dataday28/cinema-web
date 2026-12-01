import { describe, expect, it } from 'vitest';

import type { MediaSegment } from '../types/playback';

import { getActiveSkipSegment, getNextEpisodeTiming, getSkipTarget } from './playbackTimeline';

const segments: MediaSegment[] = [
    { kind: 'Recap', start: 0, end: 40 },
    { kind: 'Intro', start: 60, end: 120 },
    { kind: 'Outro', start: 1300, end: 1400 },
];

describe('getActiveSkipSegment', () => {
    it('devuelve el resumen o la intro en curso, nunca los créditos', () => {
        expect(getActiveSkipSegment(segments, 10)?.kind).toBe('Recap');
        expect(getActiveSkipSegment(segments, 90)?.kind).toBe('Intro');
        expect(getActiveSkipSegment(segments, 1350)).toBeUndefined();
        expect(getActiveSkipSegment(segments, 50)).toBeUndefined();
    });

    it('se oculta en el último segundo del segmento', () => {
        expect(getActiveSkipSegment(segments, 119.5)).toBeUndefined();
    });
});

describe('getSkipTarget', () => {
    it('salta al final del segmento sin pasar del final del vídeo', () => {
        expect(getSkipTarget({ kind: 'Intro', start: 0, end: 90 }, 1000)).toBe(90);
        expect(getSkipTarget({ kind: 'Intro', start: 0, end: 90 }, 60)).toBe(59);
        expect(getSkipTarget({ kind: 'Intro', start: 0, end: 90 }, 0)).toBe(90);
    });
});

describe('getNextEpisodeTiming', () => {
    it('sin créditos: tarjeta en los últimos 20 s y avance al terminar', () => {
        expect(getNextEpisodeTiming([], 1400)).toEqual({ cardStart: 1380, autoAdvanceAt: 1400 });
    });

    it('con créditos: tarjeta al empezar y avance a los 30 s', () => {
        expect(getNextEpisodeTiming(segments, 1400)).toEqual({ cardStart: 1300, autoAdvanceAt: 1330 });
    });

    it('ignora créditos en la primera mitad', () => {
        expect(getNextEpisodeTiming([{ kind: 'Outro', start: 100, end: 200 }], 1400)).toEqual({
            cardStart: 1380,
            autoAdvanceAt: 1400,
        });
    });
});
