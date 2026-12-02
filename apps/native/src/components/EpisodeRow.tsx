import Ionicons from '@expo/vector-icons/Ionicons';
import type { Episode } from '@jellyfin-cinema/core/types/media';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    episode: Episode;
    /** Episodio que toca ver (resaltado, como en la web V3.3). */
    highlighted: boolean;
    onPress: (episode: Episode) => void;
}

/** Episodio empezado y sin terminar. */
function inProgress(episode: Episode): boolean {
    return episode.progress !== undefined && episode.progress > 0 && !episode.watched;
}

/** "45 min" o, si está empezado, "Quedan 20 min". */
function durationLabel(episode: Episode): string | undefined {
    if (!episode.runtime) return undefined;
    if (!inProgress(episode)) return `${episode.runtime} min`;

    const left = Math.max(1, Math.round(episode.runtime * (1 - (episode.progress ?? 0) / 100)));

    return `Quedan ${left} min`;
}

/**
 * Fila de episodio: miniatura, número y título, duración, sinopsis y progreso.
 * En el móvil (V12.6f) el episodio que toca ver lleva la etiqueta "Continuar"
 * o "Siguiente" y un icono de reproducir sobre la miniatura.
 */
export function EpisodeRow({ episode, highlighted, onPress }: Props) {
    const [imageFailed, setImageFailed] = useState(false);
    const started = inProgress(episode);
    const duration = durationLabel(episode);
    const badge = highlighted && !Platform.isTV ? (started ? 'Continuar' : 'Siguiente') : undefined;

    return (
        <Pressable
            onPress={() => onPress(episode)}
            accessibilityRole="button"
            accessibilityLabel={`Episodio ${episode.episodeNumber}, ${episode.title}${episode.watched ? ', visto' : ''}${badge ? `, ${badge.toLowerCase()}` : ''}${started && duration ? `, ${duration.toLowerCase()}` : ''}`}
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

                {badge && (
                    <View style={styles.playBadge}>
                        <View style={styles.playCircle}>
                            <Ionicons name="play" size={16} color="#fff" style={styles.playIcon} />
                        </View>
                    </View>
                )}

                {started && (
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
                {badge && <Text style={styles.badge}>{badge}</Text>}
                <Text style={styles.title} numberOfLines={2}>
                    {episode.episodeNumber}. {episode.title}
                </Text>
                {duration ? <Text style={[styles.meta, started && styles.metaStarted]}>{duration}</Text> : null}
                {episode.description ? (
                    <Text style={styles.description} numberOfLines={Platform.isTV ? 3 : 2}>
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
    playBadge: {
        ...StyleSheet.absoluteFill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    playCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.7)',
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    playIcon: {
        // El triángulo parece descentrado si no se desplaza un poco.
        marginLeft: 2,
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
    badge: {
        alignSelf: 'flex-start',
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        overflow: 'hidden',
        backgroundColor: '#dc2626',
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
    metaStarted: {
        color: '#f87171',
    },
    description: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
    },
});
