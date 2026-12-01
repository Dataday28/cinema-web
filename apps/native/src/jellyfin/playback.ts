import {
    DlnaProfileType,
    PlayMethod,
    SubtitleDeliveryMethod,
    type DeviceProfile,
} from '@jellyfin/sdk/lib/generated-client/models';
import { getMediaInfoApi } from '@jellyfin/sdk/lib/utils/api/media-info-api';
import { getSessionApi } from '@jellyfin/sdk/lib/utils/api/session-api';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';

import { createApi } from './client';
import type { StoredSession } from './session';

/** 1 segundo = 10.000.000 ticks de Jellyfin. */
export const TICKS_PER_SECOND = 10_000_000;

export interface NativePlayback {
    itemId: string;
    title: string;
    url: string;
    isHls: boolean;
    /** Cabeceras para el reproductor: el token va aquí, no en la URL. */
    headers: Record<string, string>;
    method: PlayMethod;
    mediaSourceId: string;
    playSessionId?: string;
    startSeconds: number;
}

/**
 * Perfil para ExoPlayer (Media3) de la prueba de concepto. Más amplio que el
 * de la web: MKV, HEVC y VP9 en reproducción directa. AC3/E-AC3/DTS se
 * convierten a AAC porque el emulador no los decodifica; en la TV real se
 * revisará (V12.4: perfil según las capacidades del dispositivo).
 */
function createExoPlayerProfile(): DeviceProfile {
    return {
        Name: 'Jellyfin Cinema Android (PoC)',
        MaxStreamingBitrate: 60_000_000,
        MaxStaticBitrate: 100_000_000,
        DirectPlayProfiles: [
            {
                Type: DlnaProfileType.Video,
                Container: 'mp4,m4v,mkv,webm,mov',
                VideoCodec: 'h264,hevc,vp9,av1',
                AudioCodec: 'aac,mp3,opus,flac,vorbis',
            },
        ],
        TranscodingProfiles: [
            {
                Type: DlnaProfileType.Video,
                Container: 'ts',
                VideoCodec: 'h264',
                AudioCodec: 'aac',
                Protocol: 'hls',
                Context: 'Streaming',
                MaxAudioChannels: '6',
                MinSegments: 1,
            },
        ],
        // Subtítulos de texto dentro del archivo: ExoPlayer los lee y se eligen
        // en su menú. Los de imagen (PGS/VobSub) no están: Jellyfin los incrusta.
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

export async function getPlayback(session: StoredSession, itemId: string): Promise<NativePlayback> {
    const api = createApi(session.serverUrl, session.accessToken);

    const [infoResponse, itemResponse] = await Promise.all([
        getMediaInfoApi(api).getPostedPlaybackInfo({
            itemId,
            userId: session.userId,
            playbackInfoDto: {
                UserId: session.userId,
                DeviceProfile: createExoPlayerProfile(),
                EnableDirectPlay: true,
                EnableDirectStream: true,
                EnableTranscoding: true,
                AllowVideoStreamCopy: true,
                AllowAudioStreamCopy: true,
            },
        }),
        getLibraryApi(api).getItem({ itemId, userId: session.userId }),
    ]);

    const source = infoResponse.data.MediaSources?.[0];
    const item = itemResponse.data;

    if (!source?.Id) {
        throw new Error('Jellyfin no devolvió una fuente de reproducción');
    }

    const headers = { Authorization: `MediaBrowser Token="${session.accessToken}"` };

    const title =
        item.Type === 'Episode'
            ? `${item.SeriesName ?? ''} · T${item.ParentIndexNumber ?? '?'}:E${item.IndexNumber ?? '?'} ${item.Name ?? ''}`
            : (item.Name ?? 'Reproduciendo');

    const base = {
        itemId,
        title,
        headers,
        mediaSourceId: source.Id,
        playSessionId: infoResponse.data.PlaySessionId ?? undefined,
        startSeconds: (item.UserData?.PlaybackPositionTicks ?? 0) / TICKS_PER_SECOND,
    };

    if (source.SupportsDirectPlay) {
        const params = new URLSearchParams({ static: 'true', mediaSourceId: source.Id });

        return {
            ...base,
            url: `${session.serverUrl}/Videos/${itemId}/stream?${params.toString()}`,
            isHls: false,
            method: PlayMethod.DirectPlay,
        };
    }

    if (!source.TranscodingUrl) {
        throw new Error('Jellyfin no devolvió una URL compatible');
    }

    return {
        ...base,
        url: `${session.serverUrl}${source.TranscodingUrl}`,
        isHls: source.TranscodingSubProtocol?.toLowerCase() === 'hls' || source.TranscodingUrl.includes('.m3u8'),
        method: source.SupportsDirectStream ? PlayMethod.DirectStream : PlayMethod.Transcode,
    };
}

interface ReportArgs {
    playback: NativePlayback;
    positionSeconds: number;
    isPaused?: boolean;
}

function toReport({ playback, positionSeconds, isPaused = false }: ReportArgs) {
    return {
        ItemId: playback.itemId,
        MediaSourceId: playback.mediaSourceId,
        PlaySessionId: playback.playSessionId,
        PositionTicks: Math.max(0, Math.round(positionSeconds * TICKS_PER_SECOND)),
        IsPaused: isPaused,
        CanSeek: true,
        PlayMethod: playback.method,
    };
}

export async function reportStart(session: StoredSession, args: ReportArgs): Promise<void> {
    await getSessionApi(createApi(session.serverUrl, session.accessToken)).reportPlaybackStart({
        playbackStartInfo: toReport(args),
    });
}

export async function reportProgress(session: StoredSession, args: ReportArgs): Promise<void> {
    await getSessionApi(createApi(session.serverUrl, session.accessToken)).reportPlaybackProgress({
        playbackProgressInfo: toReport(args),
    });
}

export async function reportStopped(session: StoredSession, args: ReportArgs): Promise<void> {
    const { ItemId, MediaSourceId, PlaySessionId, PositionTicks } = toReport(args);

    await getSessionApi(createApi(session.serverUrl, session.accessToken)).reportPlaybackStopped({
        playbackStopInfo: { ItemId, MediaSourceId, PlaySessionId, PositionTicks },
    });
}
