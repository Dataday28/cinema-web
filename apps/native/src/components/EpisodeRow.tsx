import Ionicons from '@expo/vector-icons/Ionicons';
import type { Episode } from '@jellyfin-cinema/core/types/media';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    episode: Episode;
    /** Episodio que toca ver (resaltado, como en la web V3.3). */
    highlighted: boolean;
    onPress: (episode: Episode) => void;
}

/** Fila de episodio: miniatura, número y título, duración, sinopsis y progreso. */
export function EpisodeRow({ episode, highlighted, onPress }: Props) {
    const [imageFailed, setImageFailed] = useState(false);

    return (
        <Pressable
            onPress={() => onPress(episode)}
            accessibilityRole="button"
            accessibilityLabel={`Episodio ${episode.episodeNumber}, ${episode.title}${episode.watched ? ', visto' : ''}`}
            style={({ focused, pressed }) => [
                styles.row,
                highlighted && styles.highlighted,
                ((SHOW_FOCUS && focused) || pressed) && styles.focused,
            ]}
        >
            <View style={styles.thumb}>
                {episode.image && !imageFailed ? (
                    <Image
                        source={{ uri: episode.image }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        onError={() => setImageFailed(true)}
                    />
                ) : null}

                {episode.progress !== undefined && episode.progress > 0 && !episode.watched && (
                    <View style={styles.track}>
                        <View style={[styles.fill, { width: `${episode.progress}%` }]} />
                    </View>
                )}

                {episode.watched && (
                    <View style={styles.watched}>
                        <Ionicons name="checkmark" size={14} color="#000" />
                    </View>
                )}
            </View>

            <View style={styles.info}>
                <Text style={styles.title} numberOfLines={2}>
                    {episode.episodeNumber}. {episode.title}
                </Text>
                {episode.runtime ? <Text style={styles.meta}>{episode.runtime} min</Text> : null}
                {episode.description ? (
                    <Text style={styles.description} numberOfLines={3}>
                        {episode.description}
                    </Text>
                ) : null}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        gap: 12,
        padding: 8,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    highlighted: {
        backgroundColor: '#18181b',
    },
    focused: {
        borderColor: '#fff',
    },
    thumb: {
        width: 140,
        aspectRatio: 16 / 9,
        borderRadius: 6,
        overflow: 'hidden',
        backgroundColor: '#27272a',
    },
    track: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 4,
        backgroundColor: 'rgba(255,255,255,0.25)',
    },
    fill: {
        height: 4,
        backgroundColor: '#ef4444',
    },
    watched: {
        position: 'absolute',
        top: 6,
        right: 6,
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    info: {
        flex: 1,
        gap: 4,
    },
    title: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    meta: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
    },
    description: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
    },
});
