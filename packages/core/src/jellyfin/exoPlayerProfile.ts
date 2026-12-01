import {
    CodecType,
    DlnaProfileType,
    ProfileConditionType,
    ProfileConditionValue,
    SubtitleDeliveryMethod,
    type CodecProfile,
    type DeviceProfile,
} from '@jellyfin/sdk/lib/generated-client/models';

/**
 * Perfil de dispositivo para ExoPlayer (Media3) a partir de lo que el aparato
 * decodifica de verdad (V12.4). Así Jellyfin reproduce en directo lo posible
 * y solo convierte lo necesario (en la V12.0 todo se convertía).
 */

/** Capacidades del dispositivo con nombres de Android (las da el módulo nativo). */
export interface DeviceDecoderInfo {
    /** Tipos MIME de los decodificadores ("video/hevc", "audio/ac3"…). */
    decoders: string[];
    /** Audio que la salida (HDMI, barra de sonido) acepta sin convertir ("ac3", "eac3", "dts"…). */
    passthrough: string[];
    hevcMain10: boolean;
    /** Resolución máxima por códec de vídeo, con nombres de Jellyfin (h264, hevc, vp9, av1). */
    maxVideo: Partial<Record<string, { width: number; height: number }>>;
}

/** Capacidades con nombres de códec de Jellyfin. */
export interface PlaybackCapabilities {
    videoCodecs: string[];
    audioCodecs: string[];
    hevcMain10: boolean;
    maxVideo: Partial<Record<string, { width: number; height: number }>>;
}

const VIDEO_MIME: Record<string, string> = {
    'video/avc': 'h264',
    'video/hevc': 'hevc',
    'video/x-vnd.on2.vp9': 'vp9',
    'video/av01': 'av1',
};

const AUDIO_MIME: Record<string, string> = {
    'audio/mp4a-latm': 'aac',
    'audio/mpeg': 'mp3',
    'audio/ac3': 'ac3',
    'audio/eac3': 'eac3',
    'audio/eac3-joc': 'eac3',
    'audio/vnd.dts': 'dts',
    'audio/vnd.dts.hd': 'dts',
    'audio/true-hd': 'truehd',
    'audio/opus': 'opus',
    'audio/flac': 'flac',
    'audio/vorbis': 'vorbis',
};

/** Passthrough (nombres del módulo nativo) → códec de Jellyfin. */
const PASSTHROUGH: Record<string, string> = {
    ac3: 'ac3',
    eac3: 'eac3',
    'eac3-joc': 'eac3',
    dts: 'dts',
    dtshd: 'dts',
    truehd: 'truehd',
};

/** Orden estable (Jellyfin prefiere el primero al elegir). */
const VIDEO_ORDER = ['h264', 'hevc', 'vp9', 'av1'];
const AUDIO_ORDER = ['aac', 'mp3', 'ac3', 'eac3', 'dts', 'truehd', 'opus', 'flac', 'vorbis'];

function ordered(values: Set<string>, order: string[]): string[] {
    return order.filter((value) => values.has(value));
}

/** Traduce los decodificadores de Android a códecs de Jellyfin. */
export function toPlaybackCapabilities(info: DeviceDecoderInfo): PlaybackCapabilities {
    const video = new Set<string>();
    const audio = new Set<string>();

    for (const mime of info.decoders) {
        const lower = mime.toLowerCase();
        const videoCodec = VIDEO_MIME[lower];
        const audioCodec = AUDIO_MIME[lower];

        if (videoCodec) video.add(videoCodec);
        if (audioCodec) audio.add(audioCodec);
    }

    // Si la salida lo acepta sin convertir, ExoPlayer lo envía tal cual aunque no lo decodifique.
    for (const format of info.passthrough) {
        const codec = PASSTHROUGH[format.toLowerCase()];

        if (codec) audio.add(codec);
    }

    return {
        videoCodecs: ordered(video, VIDEO_ORDER),
        audioCodecs: ordered(audio, AUDIO_ORDER),
        hevcMain10: info.hevcMain10,
        maxVideo: info.maxVideo,
    };
}

export function createExoPlayerProfile(capabilities: PlaybackCapabilities): DeviceProfile {
    // Sin capacidades (no debería pasar): lo mínimo que cualquier Android decodifica.
    const videoCodecs = capabilities.videoCodecs.length > 0 ? capabilities.videoCodecs : ['h264'];
    const audioCodecs = capabilities.audioCodecs.length > 0 ? capabilities.audioCodecs : ['aac', 'mp3'];

    const codecProfiles: CodecProfile[] = [];

    // Sin decodificador de 10 bits: solo HEVC Main (8 bits); lo demás se convierte.
    if (videoCodecs.includes('hevc') && !capabilities.hevcMain10) {
        codecProfiles.push({
            Type: CodecType.Video,
            Codec: 'hevc',
            Conditions: [
                {
                    Condition: ProfileConditionType.EqualsAny,
                    Property: ProfileConditionValue.VideoProfile,
                    Value: 'main',
                    IsRequired: false,
                },
            ],
        });
    }

    // Resolución máxima que admite cada decodificador.
    for (const codec of videoCodecs) {
        const max = capabilities.maxVideo[codec];

        if (!max) continue;

        codecProfiles.push({
            Type: CodecType.Video,
            Codec: codec,
            Conditions: [
                { Condition: ProfileConditionType.LessThanEqual, Property: ProfileConditionValue.Width, Value: String(max.width), IsRequired: false },
                { Condition: ProfileConditionType.LessThanEqual, Property: ProfileConditionValue.Height, Value: String(max.height), IsRequired: false },
            ],
        });
    }

    // Conversión: H.264 (lo decodifica todo Android) y AAC, o AC3 si la salida lo acepta (5.1).
    const transcodeAudio = audioCodecs.includes('ac3') ? 'aac,ac3' : 'aac';

    return {
        Name: 'Jellyfin Cinema Android',
        // Red local: margen amplio para 4K en directo.
        MaxStreamingBitrate: 120_000_000,
        MaxStaticBitrate: 200_000_000,
        DirectPlayProfiles: [
            {
                Type: DlnaProfileType.Video,
                Container: 'mp4,m4v,mkv,webm,mov,ts',
                VideoCodec: videoCodecs.join(','),
                AudioCodec: audioCodecs.join(','),
            },
        ],
        TranscodingProfiles: [
            {
                Type: DlnaProfileType.Video,
                Container: 'ts',
                VideoCodec: 'h264',
                AudioCodec: transcodeAudio,
                Protocol: 'hls',
                Context: 'Streaming',
                MaxAudioChannels: '6',
                MinSegments: 1,
                // Sin esto Jellyfin no mete el subtítulo elegido en la lista HLS y,
                // con conversión, el reproductor no recibe ningún subtítulo.
                EnableSubtitlesInManifest: true,
            },
        ],
        CodecProfiles: codecProfiles,
        // Subtítulos de texto dentro del archivo: ExoPlayer los lee. Los de imagen
        // (PGS/VobSub) no están: Jellyfin los incrusta al convertir.
        SubtitleProfiles: [
            { Format: 'srt', Method: SubtitleDeliveryMethod.Embed },
            { Format: 'subrip', Method: SubtitleDeliveryMethod.Embed },
            { Format: 'ass', Method: SubtitleDeliveryMethod.Embed },
            { Format: 'ssa', Method: SubtitleDeliveryMethod.Embed },
            { Format: 'vtt', Method: SubtitleDeliveryMethod.Embed },
            { Format: 'vtt', Method: SubtitleDeliveryMethod.Hls },
        ],
    };
}

/** Motivos de conversión de Jellyfin (`TranscodeReason`) en español, para mostrarlos al reproducir. */
export const TRANSCODE_REASON_LABELS: Record<string, string> = {
    ContainerNotSupported: 'contenedor no compatible',
    VideoCodecNotSupported: 'códec de vídeo no compatible',
    AudioCodecNotSupported: 'códec de audio no compatible',
    SubtitleCodecNotSupported: 'subtítulos que hay que incrustar',
    AudioIsExternal: 'audio externo',
    SecondaryAudioNotSupported: 'pista de audio secundaria',
    VideoProfileNotSupported: 'perfil de vídeo no compatible',
    VideoLevelNotSupported: 'nivel de vídeo no compatible',
    VideoResolutionNotSupported: 'resolución no compatible',
    VideoBitDepthNotSupported: 'profundidad de color no compatible',
    VideoFramerateNotSupported: 'velocidad de fotogramas no compatible',
    RefFramesNotSupported: 'fotogramas de referencia no compatibles',
    AnamorphicVideoNotSupported: 'vídeo anamórfico',
    InterlacedVideoNotSupported: 'vídeo entrelazado',
    AudioChannelsNotSupported: 'canales de audio no compatibles',
    AudioProfileNotSupported: 'perfil de audio no compatible',
    AudioSampleRateNotSupported: 'frecuencia de audio no compatible',
    AudioBitDepthNotSupported: 'profundidad de audio no compatible',
    ContainerBitrateExceedsLimit: 'bitrate demasiado alto',
    VideoBitrateNotSupported: 'bitrate de vídeo demasiado alto',
    AudioBitrateNotSupported: 'bitrate de audio demasiado alto',
    UnknownVideoStreamInfo: 'información de vídeo desconocida',
    UnknownAudioStreamInfo: 'información de audio desconocida',
    DirectPlayError: 'falló la reproducción directa',
    VideoRangeTypeNotSupported: 'HDR no compatible',
    VideoCodecTagNotSupported: 'etiqueta de códec no compatible',
    StreamCountExceedsLimit: 'demasiadas pistas',
};

/**
 * Motivos de conversión que Jellyfin incluye en la URL de conversión
 * (`TranscodeReasons=VideoCodecNotSupported,AudioCodecNotSupported`), en español.
 */
export function getTranscodeReasons(transcodingUrl: string | null | undefined): string[] {
    if (!transcodingUrl) return [];

    const match = /[?&]TranscodeReasons=([^&]*)/i.exec(transcodingUrl);

    if (!match?.[1]) return [];

    return decodeURIComponent(match[1])
        .split(',')
        .map((reason) => reason.trim())
        .filter(Boolean)
        .map((reason) => TRANSCODE_REASON_LABELS[reason] ?? reason);
}
