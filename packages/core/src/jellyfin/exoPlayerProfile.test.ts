import { describe, expect, it } from 'vitest';

import { createExoPlayerProfile, getTranscodeReasons, toPlaybackCapabilities } from './exoPlayerProfile';

describe('toPlaybackCapabilities', () => {
    it('traduce los decodificadores de Android a códecs de Jellyfin, sin repetir y en orden', () => {
        const caps = toPlaybackCapabilities({
            decoders: ['video/hevc', 'video/avc', 'audio/mp4a-latm', 'audio/eac3', 'audio/eac3-joc', 'image/vnd.android.heic'],
            passthrough: [],
            hevcMain10: true,
            maxVideo: {},
        });

        expect(caps.videoCodecs).toEqual(['h264', 'hevc']);
        expect(caps.audioCodecs).toEqual(['aac', 'eac3']);
    });

    it('el audio con passthrough cuenta aunque no haya decodificador (TV con barra de sonido)', () => {
        const caps = toPlaybackCapabilities({
            decoders: ['video/avc', 'audio/mp4a-latm'],
            passthrough: ['ac3', 'dtshd', 'desconocido'],
            hevcMain10: false,
            maxVideo: {},
        });

        expect(caps.audioCodecs).toEqual(['aac', 'ac3', 'dts']);
    });
});

describe('createExoPlayerProfile', () => {
    const base = { videoCodecs: ['h264', 'hevc'], audioCodecs: ['aac', 'ac3'], hevcMain10: true, maxVideo: {} };

    it('reproduce en directo los códecs del dispositivo', () => {
        const profile = createExoPlayerProfile(base);
        const direct = profile.DirectPlayProfiles?.[0];

        expect(direct?.VideoCodec).toBe('h264,hevc');
        expect(direct?.AudioCodec).toBe('aac,ac3');
        expect(direct?.Container).toContain('mkv');
    });

    it('sin HEVC de 10 bits, limita HEVC al perfil Main', () => {
        const profile = createExoPlayerProfile({ ...base, hevcMain10: false });

        expect(profile.CodecProfiles).toContainEqual(
            expect.objectContaining({
                Codec: 'hevc',
                Conditions: [expect.objectContaining({ Property: 'VideoProfile', Value: 'main' })],
            })
        );
        expect(createExoPlayerProfile(base).CodecProfiles).toEqual([]);
    });

    it('limita la resolución a la del decodificador', () => {
        const profile = createExoPlayerProfile({ ...base, maxVideo: { hevc: { width: 1920, height: 1080 } } });
        const hevc = profile.CodecProfiles?.find((item) => item.Codec === 'hevc');

        expect(hevc?.Conditions?.map((condition) => [condition.Property, condition.Value])).toEqual([
            ['Width', '1920'],
            ['Height', '1080'],
        ]);
    });

    it('con conversión, los subtítulos de texto viajan dentro de la lista HLS', () => {
        const profile = createExoPlayerProfile(base);

        expect(profile.TranscodingProfiles?.[0]?.EnableSubtitlesInManifest).toBe(true);
        expect(profile.SubtitleProfiles).toContainEqual({ Format: 'vtt', Method: 'Hls' });
    });

    it('convierte a H.264 con AAC, y AC3 si la salida lo acepta', () => {
        expect(createExoPlayerProfile(base).TranscodingProfiles?.[0]?.AudioCodec).toBe('aac,ac3');
        expect(createExoPlayerProfile({ ...base, audioCodecs: ['aac'] }).TranscodingProfiles?.[0]?.AudioCodec).toBe('aac');
    });

    it('sin capacidades, usa lo mínimo de cualquier Android', () => {
        const direct = createExoPlayerProfile({ videoCodecs: [], audioCodecs: [], hevcMain10: false, maxVideo: {} })
            .DirectPlayProfiles?.[0];

        expect(direct?.VideoCodec).toBe('h264');
        expect(direct?.AudioCodec).toBe('aac,mp3');
    });
});

describe('getTranscodeReasons', () => {
    it('lee los motivos de la URL de conversión en español', () => {
        expect(
            getTranscodeReasons('/videos/1/master.m3u8?api_key=x&TranscodeReasons=AudioCodecNotSupported,VideoRangeTypeNotSupported')
        ).toEqual(['códec de audio no compatible', 'HDR no compatible']);
    });

    it('conserva motivos desconocidos y tolera URLs sin motivos', () => {
        expect(getTranscodeReasons('/x?TranscodeReasons=Nuevo%2CContainerNotSupported')).toEqual([
            'Nuevo',
            'contenedor no compatible',
        ]);
        expect(getTranscodeReasons('/x?a=1')).toEqual([]);
        expect(getTranscodeReasons(undefined)).toEqual([]);
    });
});
