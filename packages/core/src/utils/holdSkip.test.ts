import { describe, expect, it } from 'vitest';

import { getHoldSkipSeconds } from './holdSkip';

describe('getHoldSkipSeconds', () => {
    it('empieza en 10 s y acelera hasta 60 s', () => {
        expect(getHoldSkipSeconds(0)).toBe(10);
        expect(getHoldSkipSeconds(4)).toBe(10);
        expect(getHoldSkipSeconds(5)).toBe(20);
        expect(getHoldSkipSeconds(12)).toBe(30);
        expect(getHoldSkipSeconds(100)).toBe(60);
    });
});
