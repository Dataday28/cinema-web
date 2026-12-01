import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client/models';

import type { AudioTrack, SubtitleTrack } from '../types/playback';

/**
 * Pistas de audio y subtítulos de una fuente de Jellyfin (los `MediaStreams`
 * de PlaybackInfo). Son todas las del archivo, aunque se reproduzca con
 * conversión (que solo envía la elegida): con esto se arma el menú de pistas.
 */
export function mapAudioTracks(source: MediaSourceInfo): AudioTrack[] {
    return (source.MediaStreams ?? [])
        .filter((stream) => stream.Type === 'Audio')
        .map((stream) => ({
            index: stream.Index ?? 0,
            codec: stream.Codec ?? undefined,
            language: stream.Language ?? undefined,
            title: stream.DisplayTitle ?? stream.Title ?? undefined,
            channels: stream.Channels ?? undefined,
            isDefault: stream.IsDefault ?? false,
        }));
}

/**
 * Posición, entre las pistas que ve el reproductor, de la pista elegida en
 * Jellyfin (V12.4b). `candidates` son las pistas de Jellyfin que llegan al
 * reproductor, en el orden del archivo o de la lista HLS (p. ej. con
 * conversión, todos los subtítulos de texto). Si el número coincide, se usa la
 * misma posición; si no, el n-ésimo del mismo idioma. -1 si no se encuentra.
 */
export function findPlayerTrackPosition(
    candidates: { index: number; language?: string }[],
    selectedIndex: number | undefined,
    playerTracks: { language?: string | null }[]
): number {
    const position = candidates.findIndex((track) => track.index === selectedIndex);
    const selected = candidates[position];

    if (!selected) return -1;
    if (candidates.length === playerTracks.length) return position;

    const language = selected.language?.toLowerCase();

    if (!language) return position < playerTracks.length ? position : -1;

    const same = (value?: string | null) => value?.toLowerCase() === language;
    const nth = candidates.slice(0, position).filter((track) => same(track.language)).length;
    const matches = playerTracks.map((track, index) => ({ track, index })).filter(({ track }) => same(track.language));

    return (matches[nth] ?? matches[0])?.index ?? -1;
}

export function mapSubtitleTracks(source: MediaSourceInfo): SubtitleTrack[] {
    return (source.MediaStreams ?? [])
        .filter((stream) => stream.Type === 'Subtitle')
        .map((stream) => ({
            index: stream.Index ?? 0,
            codec: stream.Codec ?? undefined,
            language: stream.Language ?? undefined,
            title: stream.DisplayTitle ?? stream.Title ?? undefined,
            isDefault: stream.IsDefault ?? false,
            isForced: stream.IsForced ?? false,
            isExternal: stream.IsExternal ?? false,
            deliveryMethod: stream.DeliveryMethod ?? undefined,
            deliveryUrl: stream.DeliveryUrl ?? undefined,
        }));
}
