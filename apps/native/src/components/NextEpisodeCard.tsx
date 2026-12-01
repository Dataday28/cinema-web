import type { Episode } from '@jellyfin-cinema/core/types/media';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { FocusButton } from './FocusButton';
import { tvFont } from '../theme/tv';

interface Props {
    episode: Episode;
    /** Segundos hasta pasar solo al siguiente (Infinity = sin cuenta atrás). */
    secondsLeft: number;
    onPlayNow: () => void;
    onDismiss: () => void;
    /** Más arriba cuando los controles del reproductor están visibles. */
    raised?: boolean;
}

/**
 * Tarjeta "Siguiente episodio" al final de un episodio (V12.4c), como la web:
 * en los últimos 20 s o al empezar los créditos. En la TV recibe el foco.
 */
export function NextEpisodeCard({ episode, secondsLeft, onPlayNow, onDismiss, raised = false }: Props) {
    const [imageFailed, setImageFailed] = useState(false);
    const countdown = Number.isFinite(secondsLeft) ? Math.max(0, Math.ceil(secondsLeft)) : null;

    return (
        <View style={[styles.card, raised && styles.raised]}>
            {episode.image && !imageFailed ? (
                <Image source={{ uri: episode.image }} style={styles.image} onError={() => setImageFailed(true)} />
            ) : null}
            <View style={styles.body}>
                <Text style={styles.label}>
                    Siguiente episodio{countdown !== null ? ` en ${countdown} s` : ''}
                </Text>
                <Text style={styles.title} numberOfLines={2}>
                    T{episode.seasonNumber}:E{episode.episodeNumber} · {episode.title}
                </Text>
                <View style={styles.actions}>
                    <FocusButton label="Reproducir ahora" variant="primary" onPress={onPlayNow} hasTVPreferredFocus />
                    <FocusButton label="Ocultar" onPress={onDismiss} />
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        position: 'absolute',
        right: 20,
        bottom: 90,
        maxWidth: 520,
        flexDirection: 'row',
        gap: 12,
        padding: 12,
        borderRadius: 12,
        backgroundColor: 'rgba(24,24,27,0.92)',
    },
    raised: {
        bottom: 120,
    },
    image: {
        width: 128,
        aspectRatio: 16 / 9,
        borderRadius: 6,
        backgroundColor: '#27272a',
    },
    body: {
        flexShrink: 1,
        gap: 6,
    },
    label: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    title: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    actions: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 4,
    },
});
