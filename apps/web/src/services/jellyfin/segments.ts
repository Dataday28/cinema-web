import {
    getMediaSegmentApi,
} from '@jellyfin/sdk/lib/utils/api/media-segment-api';

import {
    MediaSegmentType,
} from '@jellyfin/sdk/lib/generated-client/models';

import type {
    MediaSegment,
    MediaSegmentKind,
} from '../../types/playback';

import { ticksToSeconds } from '../../utils/time';

import { createJellyfinApi } from './client';

const SUPPORTED_KINDS: MediaSegmentKind[] = [
    MediaSegmentType.Intro,
    MediaSegmentType.Recap,
    MediaSegmentType.Outro,
];

/**
 * Segmentos Intro/Recap/Outro de un elemento. Si el servidor no tiene
 * segmentos (sin plugin o sin analizar) devuelve una lista vacía.
 */
export async function getMediaSegments(
    itemId: string,
    accessToken: string
): Promise<MediaSegment[]> {

    const api =
        createJellyfinApi(accessToken);

    const response =
        await getMediaSegmentApi(api)
            .getItemSegments({
                itemId,
                includeSegmentTypes: SUPPORTED_KINDS,
            });

    const segments: MediaSegment[] = [];

    for (const dto of response.data.Items ?? []) {
        const kind = dto.Type as MediaSegmentKind | undefined;

        if (!kind || !SUPPORTED_KINDS.includes(kind)) {
            continue;
        }

        const start = ticksToSeconds(dto.StartTicks);
        const end = ticksToSeconds(dto.EndTicks);

        // Descartar segmentos vacíos o mal formados.
        if (end - start < 1) {
            continue;
        }

        segments.push({ kind, start, end });
    }

    return segments.sort(
        (a, b) => a.start - b.start
    );
}
