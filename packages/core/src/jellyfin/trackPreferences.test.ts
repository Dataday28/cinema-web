import { describe, expect, it } from 'vitest';
import type { AudioTrack, SubtitleTrack } from '../types/playback';
import {
    parseSeriesTrackPreferences,
    pickAudioTrack,
    pickSubtitleTrack,
    rememberSeriesTrackPreference,
} from './trackPreferences';

describe('rememberSeriesTrackPreference', () => {
    it('combina con lo anterior y pone la serie al final (más reciente)', () => {
        const all = { a: { audioLanguage: 'spa' }, b: { audioLanguage: 'eng' } };
        const next = rememberSeriesTrackPreference(all, 'a', { subtitleLanguage: null });

        expect(Object.keys(next)).toEqual(['b', 'a']);
        expect(next.a).toEqual({ audioLanguage: 'spa', subtitleLanguage: null });
        expect(all.a).toEqual({ audioLanguage: 'spa' }); // no modifica el original
    });

    it('olvida las series menos recientes por encima del máximo', () => {
        const next = rememberSeriesTrackPreference({ a: {}, b: {} }, 'c', { audioLanguage: 'spa' }, 2);

        expect(Object.keys(next)).toEqual(['b', 'c']);
    });

    it('parseSeriesTrackPreferences descarta datos no válidos', () => {
        expect(parseSeriesTrackPreferences(null)).toEqual({});
        expect(parseSeriesTrackPreferences([1])).toEqual({});
        expect(parseSeriesTrackPreferences({ a: { audioLanguage: 'spa' } })).toEqual({ a: { audioLanguage: 'spa' } });
    });
});

function audio(index: number, language?: string, isDefault = false): AudioTrack {
    return { index, language, isDefault };
}

function subtitle(index: number, language?: string, isForced = false): SubtitleTrack {
    return {
        index,
        language,
        isDefault: false,
        isForced,
        isExternal: false,
    };
}

describe('pickAudioTrack', () => {
    const tracks = [
        audio(1, 'spa'),
        audio(2, 'jpn'),
        audio(3, 'jpn', true),
    ];

    it('sin preferencia no elige nada (se usa la del servidor)', () => {
        expect(pickAudioTrack(tracks, undefined)).toBeUndefined();
        expect(pickAudioTrack(tracks, {})).toBeUndefined();
    });

    it('elige el idioma preferido, priorizando la pista por defecto', () => {
        expect(pickAudioTrack(tracks, { audioLanguage: 'jpn' })).toBe(3);
        expect(pickAudioTrack(tracks, { audioLanguage: 'spa' })).toBe(1);
    });

    it('no distingue mayúsculas', () => {
        expect(pickAudioTrack(tracks, { audioLanguage: 'SPA' })).toBe(1);
    });

    it('si el episodio no tiene ese idioma no elige nada', () => {
        expect(pickAudioTrack(tracks, { audioLanguage: 'eng' })).toBeUndefined();
    });
});

describe('pickSubtitleTrack', () => {
    const tracks = [
        subtitle(5, 'spa', true),
        subtitle(6, 'spa'),
        subtitle(7, 'eng'),
        subtitle(8),
    ];

    it('subtítulos desactivados o sin preferencia → nada', () => {
        expect(pickSubtitleTrack(tracks, { subtitleLanguage: null })).toBeUndefined();
        expect(pickSubtitleTrack(tracks, undefined)).toBeUndefined();
    });

    it('respeta si la preferencia era de subtítulos forzados o completos', () => {
        expect(pickSubtitleTrack(tracks, { subtitleLanguage: 'spa', subtitleForced: false })).toBe(6);
        expect(pickSubtitleTrack(tracks, { subtitleLanguage: 'spa', subtitleForced: true })).toBe(5);
    });

    it('si no hay del mismo tipo, usa otro del mismo idioma', () => {
        expect(pickSubtitleTrack(tracks, { subtitleLanguage: 'eng', subtitleForced: true })).toBe(7);
    });

    it('idioma inexistente → nada', () => {
        expect(pickSubtitleTrack(tracks, { subtitleLanguage: 'fra' })).toBeUndefined();
    });
});
