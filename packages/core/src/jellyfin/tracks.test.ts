import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models';
import { describe, expect, it } from 'vitest';

import { findPlayerTrackPosition, mapAudioTracks, mapSubtitleTracks } from './tracks';

describe('findPlayerTrackPosition', () => {
    const candidates = [
        { index: 3, language: 'spa' }, // forzados
        { index: 4, language: 'spa' },
        { index: 5, language: 'eng' },
    ];

    it('mismo número de pistas: la misma posición (no la primera)', () => {
        expect(findPlayerTrackPosition(candidates, 4, [{}, {}, {}])).toBe(1);
        expect(findPlayerTrackPosition(candidates, 5, [{}, {}, {}])).toBe(2);
    });

    it('número distinto: el n-ésimo del mismo idioma', () => {
        const player = [{ language: 'eng' }, { language: 'spa' }, { language: 'spa' }, { language: 'por' }];

        expect(findPlayerTrackPosition(candidates, 4, player)).toBe(2);
        expect(findPlayerTrackPosition(candidates, 5, player)).toBe(0);
    });

    it('sin pista elegida o sin coincidencias: -1', () => {
        expect(findPlayerTrackPosition(candidates, undefined, [{}, {}, {}])).toBe(-1);
        expect(findPlayerTrackPosition(candidates, 99, [{}, {}, {}])).toBe(-1);
        expect(findPlayerTrackPosition(candidates, 5, [{ language: 'spa' }])).toBe(-1);
    });
});

const source: MediaSourceInfo = {
    MediaStreams: [
        { Type: 'Video', Index: 0, Codec: 'hevc' },
        { Type: 'Audio', Index: 1, Codec: 'ac3', Language: 'spa', DisplayTitle: 'Español - Dolby Digital - 5.1', Channels: 6, IsDefault: true },
        { Type: 'Audio', Index: 2, Codec: 'eac3', Language: 'eng', Title: 'Inglés' },
        { Type: 'Subtitle', Index: 3, Codec: 'subrip', Language: 'spa', IsForced: true, DisplayTitle: 'Forzados' },
        { Type: 'Subtitle', Index: 4, Codec: 'subrip', Language: 'eng', IsExternal: true, DeliveryMethod: 'External', DeliveryUrl: '/x.srt' },
    ],
};

describe('pistas de una fuente', () => {
    it('lista solo el audio, con su título, idioma, canales y la pista por defecto', () => {
        expect(mapAudioTracks(source)).toEqual([
            { index: 1, codec: 'ac3', language: 'spa', title: 'Español - Dolby Digital - 5.1', channels: 6, isDefault: true },
            { index: 2, codec: 'eac3', language: 'eng', title: 'Inglés', channels: undefined, isDefault: false },
        ]);
    });

    it('lista los subtítulos con forzados, externos y su forma de entrega', () => {
        const subtitles = mapSubtitleTracks(source);

        expect(subtitles.map((track) => [track.index, track.isForced, track.isExternal])).toEqual([
            [3, true, false],
            [4, false, true],
        ]);
        expect(subtitles[1]?.deliveryUrl).toBe('/x.srt');
    });

    it('sin pistas, listas vacías', () => {
        expect(mapAudioTracks({})).toEqual([]);
        expect(mapSubtitleTracks({ MediaStreams: null })).toEqual([]);
    });
});
