import {
    createExoPlayerProfile,
    getTranscodeReasons,
    toPlaybackCapabilities,
} from '@jellyfin-cinema/core/jellyfin/exoPlayerProfile';
import { mapAudioTracks, mapSubtitleTracks } from '@jellyfin-cinema/core/jellyfin/tracks';
import { pickTrickplayInfo } from '@jellyfin-cinema/core/jellyfin/trickplay';
import type { AudioTrack, SubtitleTrack, TrickplayInfo } from '@jellyfin-cinema/core/types/playback';
import { secondsToTicks, ticksToSeconds } from '@jellyfin-cinema/core/utils/time';
import { PlayMethod, type DeviceProfile } from '@jellyfin/sdk/lib/generated-client/models';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { getMediaInfoApi } from '@jellyfin/sdk/lib/utils/api/media-info-api';
import { getSessionApi } from '@jellyfin/sdk/lib/utils/api/session-api';

import { getDeviceCodecCapabilities } from '../../modules/device-codecs';
import { createApi } from './client';
import type { StoredSession } from './session';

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
    /** Motivos de la conversión en el servidor (vacío si se reproduce en directo). */
    transcodeReasons: string[];
    /** Conversión total pedida tras fallar la reproducción directa. */
    forcedTranscode: boolean;
    /** Todas las pistas del archivo (aunque con conversión solo llegue la elegida). */
    audioTracks: AudioTrack[];
    subtitleTracks: SubtitleTrack[];
    /** Índice (Jellyfin) de la pista de audio que se reproduce. */
    selectedAudioIndex?: number;
    /** Índice del subtítulo activo; undefined = desactivados. */
    selectedSubtitleIndex?: number;
    /** Serie del episodio (preferencias de pistas por serie). */
    seriesId?: string;
    /** Miniaturas para la barra de progreso (V12.6h); si el servidor no las generó, nada. */
    trickplay?: TrickplayInfo;
}

export interface PlaybackOptions {
    /**
     * Convertir audio y vídeo en el servidor: reintento cuando el reproductor
     * no puede con el archivo original (como la web, V4.2b).
     */
    forceTranscode?: boolean;
    /** Empezar aquí en vez de en la posición guardada (p. ej. al reintentar). */
    startSeconds?: number;
    /** Pista de audio (índice de Jellyfin); sin ella, la predeterminada. */
    audioStreamIndex?: number;
    /** Subtítulo (índice); null = desactivados; undefined = el predeterminado. */
    subtitleStreamIndex?: number | null;
    /** Misma versión del archivo al cambiar de pista. */
    mediaSourceId?: string;
}

let profilePromise: Promise<DeviceProfile> | null = null;

/**
 * Perfil según lo que decodifica el dispositivo (módulo nativo DeviceCodecs +
 * `core`). Se calcula una vez; si el módulo falla, se usa el mínimo seguro.
 */
function getDeviceProfile(): Promise<DeviceProfile> {
    profilePromise ??= getDeviceCodecCapabilities()
        .then((info) => createExoPlayerProfile(toPlaybackCapabilities(info)))
        .catch(() => createExoPlayerProfile({ videoCodecs: [], audioCodecs: [], hevcMain10: false, maxVideo: {} }));

    return profilePromise;
}

export async function getPlayback(
    session: StoredSession,
    itemId: string,
    { forceTranscode = false, startSeconds, audioStreamIndex, subtitleStreamIndex, mediaSourceId }: PlaybackOptions = {}
): Promise<NativePlayback> {
    const api = createApi(session.serverUrl, session.accessToken);
    const deviceProfile = await getDeviceProfile();
    // Jellyfin: -1 = sin subtítulos.
    const subtitleIndex = subtitleStreamIndex === null ? -1 : subtitleStreamIndex;

    const [infoResponse, itemResponse] = await Promise.all([
        getMediaInfoApi(api).getPostedPlaybackInfo({
            itemId,
            userId: session.userId,
            mediaSourceId,
            audioStreamIndex,
            subtitleStreamIndex: subtitleIndex,
            playbackInfoDto: {
                UserId: session.userId,
                MediaSourceId: mediaSourceId,
                AudioStreamIndex: audioStreamIndex,
                SubtitleStreamIndex: subtitleIndex,
                DeviceProfile: deviceProfile,
                EnableDirectPlay: !forceTranscode,
                EnableDirectStream: !forceTranscode,
                EnableTranscoding: true,
                AllowVideoStreamCopy: !forceTranscode,
                AllowAudioStreamCopy: !forceTranscode,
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
        startSeconds: startSeconds ?? ticksToSeconds(item.UserData?.PlaybackPositionTicks ?? undefined),
        transcodeReasons: [] as string[],
        forcedTranscode: forceTranscode,
        audioTracks: mapAudioTracks(source),
        subtitleTracks: mapSubtitleTracks(source),
        selectedAudioIndex: audioStreamIndex ?? source.DefaultAudioStreamIndex ?? undefined,
        selectedSubtitleIndex:
            subtitleStreamIndex === null
                ? undefined
                : (subtitleStreamIndex ??
                  (source.DefaultSubtitleStreamIndex !== undefined &&
                  source.DefaultSubtitleStreamIndex !== null &&
                  source.DefaultSubtitleStreamIndex >= 0
                      ? source.DefaultSubtitleStreamIndex
                      : undefined)),
        seriesId: item.Type === 'Episode' ? (item.SeriesId ?? undefined) : undefined,
        trickplay: pickTrickplayInfo(item.Trickplay, source.Id),
    };

    if (source.SupportsDirectPlay && !forceTranscode) {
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
        method: source.SupportsDirectStream && !forceTranscode ? PlayMethod.DirectStream : PlayMethod.Transcode,
        transcodeReasons: getTranscodeReasons(source.TranscodingUrl),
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
        PositionTicks: secondsToTicks(Math.max(0, positionSeconds)),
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
