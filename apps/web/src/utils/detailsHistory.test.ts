import { describe, expect, it } from 'vitest';
import { hasDetailsHistoryEntry, withDetailsHistoryEntry } from './detailsHistory';

describe('detailsHistory', () => {
    it('reconoce solo la entrada marcada', () => {
        expect(hasDetailsHistoryEntry({ mediaDetails: true })).toBe(true);
        expect(hasDetailsHistoryEntry({ mediaDetails: 'true' })).toBe(false);
        expect(hasDetailsHistoryEntry({ from: '/series' })).toBe(false);
        expect(hasDetailsHistoryEntry(null)).toBe(false);
        expect(hasDetailsHistoryEntry(undefined)).toBe(false);
        expect(hasDetailsHistoryEntry('mediaDetails')).toBe(false);
        expect(hasDetailsHistoryEntry([true])).toBe(false);
    });

    it('añade la marca conservando el estado anterior', () => {
        expect(withDetailsHistoryEntry({ from: '/series' })).toEqual({
            from: '/series',
            mediaDetails: true,
        });
    });

    it('crea el estado si no había o no era un objeto', () => {
        expect(withDetailsHistoryEntry(null)).toEqual({ mediaDetails: true });
        expect(withDetailsHistoryEntry('x')).toEqual({ mediaDetails: true });
    });

    it('no modifica el estado original', () => {
        const original = { from: '/' };
        withDetailsHistoryEntry(original);

        expect(original).toEqual({ from: '/' });
    });
});
