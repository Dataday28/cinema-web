import { describe, expect, it } from 'vitest';
import { formatPlayerTime, secondsToTicks, ticksToSeconds } from './time';

describe('ticks de Jellyfin (100 ns)', () => {
    it('convierte en ambos sentidos', () => {
        expect(ticksToSeconds(10_000_000)).toBe(1);
        expect(secondsToTicks(1.5)).toBe(15_000_000);
        expect(ticksToSeconds(secondsToTicks(90))).toBe(90);
    });

    it('sin valor → 0', () => {
        expect(ticksToSeconds(undefined)).toBe(0);
        expect(ticksToSeconds(0)).toBe(0);
    });
});

describe('formatPlayerTime', () => {
    it.each([
        [0, '0:00'],
        [5, '0:05'],
        [65, '1:05'],
        [3600, '1:00:00'],
        [3725.9, '1:02:05'],
    ])('%f s → %s', (seconds, expected) => {
        expect(formatPlayerTime(seconds)).toBe(expected);
    });

    it('valores inválidos o negativos no rompen el formato', () => {
        expect(formatPlayerTime(Number.NaN)).toBe('0:00');
        expect(formatPlayerTime(Infinity)).toBe('0:00');
        expect(formatPlayerTime(-10)).toBe('0:00');
    });
});
