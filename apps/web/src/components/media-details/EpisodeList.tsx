import type { Episode } from '@jellyfin-cinema/core/types/media';

import { EpisodeCard } from './EpisodeCard';

interface EpisodeListProps {
    episodes: Episode[];
    highlightEpisodeId?: string;
}

export function EpisodeList({
    episodes,
    highlightEpisodeId,
}: EpisodeListProps) {
    return (
        <div className="divide-y divide-white/10">
            {episodes.map((episode) => (
                <EpisodeCard
                    key={episode.id}
                    episode={episode}
                    isHighlighted={episode.id === highlightEpisodeId}
                />
            ))}
        </div>
    );
}
